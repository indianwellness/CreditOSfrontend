
import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

type RawItem = Record<string, unknown>

type ReportItem = {
  name: string
  amount: number | null
  children: ReportItem[]
}

type ProfitLossData = {
  company?: string
  from?: string
  to?: string
  trading?: {
    income?: RawItem[]
    expense?: RawItem[]
    total_income?: number
    total_expense?: number
    opening_stock?: number
    closing_stock?: number
  }
  indirect?: {
    income?: RawItem[]
    expense?: RawItem[]
    total_income?: number
    total_expense?: number
  }
  net_profit?: number
  gross_profit?: number
  total_revenue?: number
  total_expenses?: number
}

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'

const COMPANY_ID = '1'

function getAmount(item: RawItem): number | null {
  for (const key of ['amount', 'closing_balance', 'balance', 'value', 'total']) {
    const value = item[key]
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (typeof value === 'string' && value.trim()) {
      const parsed = Number(value)
      if (Number.isFinite(parsed)) return parsed
    }
  }
  return null
}

function normalizeItems(items: unknown): ReportItem[] {
  if (!Array.isArray(items)) return []

  return items
    .filter((item): item is RawItem => typeof item === 'object' && item !== null)
    .map(item => ({
      name: String(item.name ?? item.group_name ?? item.ledger_name ?? 'Unnamed item'),
      amount: getAmount(item),
      children: normalizeItems(item.children),
    }))
}

function formatINR(value?: number | null) {
  if (value === undefined || value === null || !Number.isFinite(value)) return '—'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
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

function flattenItems(items: ReportItem[], section: string, rows: string[][], level = 0) {
  items.forEach(item => {
    rows.push([
      section,
      `${'  '.repeat(level)}${item.name}`,
      item.amount === null ? '' : String(item.amount),
    ])
    flattenItems(item.children, section, rows, level + 1)
  })
}

function escapeCSV(value: string) {
  return `"${value.replace(/"/g, '""')}"`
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
    <div className={`pl-summary-card ${variant}`}>
      <div className="pl-card-top">
        <span className="pl-label">{label}</span>
        <span className="pl-icon">{icon}</span>
      </div>
      <div className="pl-value">{formatINR(value)}</div>
      <div className="pl-description">
        <span className="pl-dot" />
        {description}
      </div>
    </div>
  )
}

function ReportRow({ item, level = 0 }: { item: ReportItem; level?: number }) {
  const [expanded, setExpanded] = useState(true)
  const hasChildren = item.children.length > 0

  return (
    <div>
      <div className="pl-row" style={{ paddingLeft: `${level * 20}px` }}>
        <div className="pl-row-name">
          {hasChildren ? (
            <button
              className="pl-expand"
              type="button"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? '−' : '+'}
            </button>
          ) : <span className="pl-placeholder" />}
          <span>{item.name}</span>
        </div>
        <strong>{formatINR(item.amount)}</strong>
      </div>

      {expanded && hasChildren && item.children.map((child, index) => (
        <ReportRow key={`${child.name}-${index}`} item={child} level={level + 1} />
      ))}
    </div>
  )
}

function ReportSection({
  title,
  items,
  total,
}: {
  title: string
  items: ReportItem[]
  total?: number
}) {
  const [expanded, setExpanded] = useState(true)

  return (
    <section className="pl-section">
      <button
        type="button"
        className="pl-section-heading"
        onClick={() => setExpanded(!expanded)}
      >
        <span>{title}</span>
        <span className="pl-section-total">
          {formatINR(total)} <b>{expanded ? '−' : '+'}</b>
        </span>
      </button>

      {expanded && (
        <div className="pl-items">
          {items.length ? items.map((item, index) => (
            <ReportRow key={`${item.name}-${index}`} item={item} />
          )) : <p className="pl-empty">No entries available.</p>}
        </div>
      )}
    </section>
  )
}

function ExportIcon() {
  return <span aria-hidden="true">↓</span>
}

export default function ProfitLoss() {
  const [report, setReport] = useState<ProfitLossData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [exportOpen, setExportOpen] = useState(false)

  useEffect(() => {
    let active = true

    async function fetchReport() {
      try {
        setLoading(true)
        setError('')

        const response = await fetch(
          `${API_BASE_URL}/api/financial/profit-loss?company_id=${COMPANY_ID}`
        )

        if (!response.ok) throw new Error(`Server returned ${response.status}`)

        const result = await response.json()
        const actualReport = result?.data?.data

        if (!result.success || !actualReport) {
          throw new Error(result.message || 'Profit & Loss data was not found.')
        }

        if (active) setReport(actualReport as ProfitLossData)
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load the report.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchReport()
    return () => { active = false }
  }, [])

  const tradingIncome = useMemo(
    () => normalizeItems(report?.trading?.income),
    [report]
  )
  const tradingExpense = useMemo(
    () => normalizeItems(report?.trading?.expense),
    [report]
  )
  const indirectIncome = useMemo(
    () => normalizeItems(report?.indirect?.income),
    [report]
  )
  const indirectExpense = useMemo(
    () => normalizeItems(report?.indirect?.expense),
    [report]
  )

  function downloadCSV() {
    if (!report) return

    const rows: string[][] = [
      ['Profit & Loss Statement'],
      ['Company', report.company || ''],
      ['Period', `${report.from || ''} to ${report.to || ''}`],
      [],
      ['Section', 'Particulars', 'Amount (INR)'],
    ]

    flattenItems(tradingIncome, 'Trading Income', rows)
    flattenItems(tradingExpense, 'Trading Expenses', rows)
    flattenItems(indirectIncome, 'Indirect Income', rows)
    flattenItems(indirectExpense, 'Indirect Expenses', rows)

    rows.push(
      [],
      ['Summary', 'Gross Profit', String(report.gross_profit ?? '')],
      ['Summary', 'Net Profit', String(report.net_profit ?? '')],
      ['Summary', 'Total Revenue', String(report.total_revenue ?? '')],
      ['Summary', 'Total Expenses', String(report.total_expenses ?? '')],
    )

    const csv = rows.map(row => row.map(escapeCSV).join(',')).join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'Profit-and-Loss.csv'
    link.click()
    URL.revokeObjectURL(url)
    setExportOpen(false)
  }

  function downloadPDF() {
    setExportOpen(false)
    window.print()
  }

  if (loading) {
    return (
      <div className="pl-message">
        <div className="pl-loader" />
        <h3>Loading Profit & Loss</h3>
        <p>Please wait while we retrieve your financial data.</p>
      </div>
    )
  }

  if (error || !report) {
    return (
      <div className="pl-message">
        <h3>Unable to load Profit & Loss</h3>
        <p>{error || 'No report data is available.'}</p>
        <button className="pl-retry" onClick={() => window.location.reload()}>
          Try again
        </button>
      </div>
    )
  }

  return (
    <>
      <main className="pl-page">
        <style>{`
          .pl-page {
            width: 100%;
            min-height: 100vh;
            padding: 38px 24px 55px;
            background: #f1eff4;
            color: #292638;
            font-family: inherit;
            box-sizing: border-box;
          }
          .pl-page * { box-sizing: border-box; }
          .pl-container { max-width: 1250px; width: 100%; margin: auto; }

          .pl-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 20px;
            margin-bottom: 28px;
          }
          .pl-eyebrow {
            color: #c02675;
            font-size: 12px;
            font-weight: 800;
            letter-spacing: 1.7px;
            text-transform: uppercase;
            margin-bottom: 10px;
          }
          .pl-title {
            font-size: clamp(29px, 3vw, 37px);
            font-weight: 800;
            letter-spacing: -1.2px;
            margin: 0 0 9px;
          }
          .pl-company { color: #565365; font-size: 15px; font-weight: 650; }
          .pl-date { color: #777487; font-size: 14px; margin-top: 8px; }

          .pl-export-wrap { position: relative; z-index: 20; }
          .pl-export-button {
            display: flex;
            align-items: center;
            gap: 10px;
            border: 0;
            border-radius: 10px;
            padding: 13px 19px;
            background: #c02675;
            color: white;
            font-weight: 750;
            font-size: 14px;
            cursor: pointer;
            box-shadow: 0 5px 14px rgba(192,38,117,.2);
          }
          .pl-export-button:hover { background: #a91d64; }
          .pl-export-menu {
            position: absolute;
            right: 0;
            top: calc(100% + 9px);
            width: 195px;
            background: white;
            border: 1px solid #e6e2eb;
            border-radius: 12px;
            padding: 6px;
            box-shadow: 0 12px 30px rgba(30,25,45,.15);
          }
          .pl-export-menu button {
            display: block;
            width: 100%;
            border: 0;
            background: transparent;
            padding: 13px;
            text-align: left;
            color: #353342;
            border-radius: 8px;
            font-size: 14px;
            cursor: pointer;
          }
          .pl-export-menu button:hover { background: #fbedf4; color: #a91d64; }

          .pl-summary {
            display: grid;
            grid-template-columns: repeat(4, minmax(0,1fr));
            gap: 16px;
            margin-bottom: 23px;
          }
          .pl-summary-card {
            background: white;
            border: 2px solid #e5e1ea;
            border-radius: 16px;
            padding: 21px;
            min-width: 0;
            box-shadow: 0 5px 18px rgba(40,30,60,.045);
            transition: border-color .22s ease, transform .22s ease, box-shadow .22s ease;
          }
          .pl-summary-card:hover {
            border-color: #c02675;
            transform: translateY(-4px);
            box-shadow: 0 12px 25px rgba(192,38,117,.16);
          }
          .pl-card-top { display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:17px; }
          .pl-label { color:#666276; font-size:13px; font-weight:700; }
          .pl-icon {
            width:36px; height:36px; display:grid; place-items:center;
            border-radius:11px; color:#b52270; background:#fceaf3; font-size:19px; font-weight:800;
          }
          .pl-value { font-size:clamp(17px,1.6vw,23px); font-weight:850; letter-spacing:-.5px; overflow-wrap:anywhere; font-variant-numeric:tabular-nums; }
          .pl-description { display:flex; align-items:center; gap:8px; color:#858194; font-size:11px; margin-top:14px; }
          .pl-dot { width:7px; height:7px; flex-shrink:0; border-radius:50%; background:#c02675; }
          .pl-summary-card.net .pl-value { color:#16836b; }
          .pl-summary-card.expense .pl-value { color:#b54747; }

          .pl-layout { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:20px; align-items:start; }
          .pl-panel {
            background:white; border:1px solid #e5e1ea; border-radius:16px;
            padding:22px; min-width:0; box-shadow:0 5px 18px rgba(40,30,60,.04);
          }
          .pl-panel-title { font-size:19px; font-weight:800; margin:0 0 18px; display:flex; align-items:center; gap:10px; }
          .pl-panel-title span { width:9px; height:9px; border-radius:50%; background:#c02675; }
          .pl-section { border:1px solid #eae6ed; border-radius:12px; overflow:hidden; margin-bottom:14px; }
          .pl-section-heading {
            width:100%; display:flex; justify-content:space-between; align-items:center; gap:10px;
            border:0; background:#f8f4f7; padding:14px; cursor:pointer; text-align:left;
            color:#343242; font-size:13px; font-weight:800;
          }
          .pl-section-total { display:flex; align-items:center; gap:12px; white-space:nowrap; }
          .pl-section-total b { color:#c02675; font-size:18px; }
          .pl-items { padding:6px 12px; }
          .pl-row {
            min-height:43px; display:flex; justify-content:space-between; align-items:center;
            gap:12px; border-bottom:1px solid #efedf1; font-size:12px;
          }
          .pl-row-name { display:flex; align-items:center; gap:8px; min-width:0; color:#565365; }
          .pl-row-name > span:last-child { overflow-wrap:anywhere; }
          .pl-row strong { white-space:nowrap; color:#343242; font-variant-numeric:tabular-nums; }
          .pl-expand {
            width:21px; height:21px; flex-shrink:0; border:1px solid #e9c5d9;
            border-radius:6px; background:#fff7fb; color:#c02675; cursor:pointer;
          }
          .pl-placeholder { width:21px; flex-shrink:0; }
          .pl-empty { color:#858194; font-size:13px; padding:8px; }
          .pl-note {
            margin-top:20px; padding:15px 17px; background:#fff5fa;
            border-left:3px solid #c02675; border-radius:9px;
            color:#6f5263; font-size:13px; line-height:1.6;
          }

          .pl-message { min-height:55vh; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; color:#777487; padding:25px; }
          .pl-message h3 { color:#292638; }
          .pl-loader { width:36px; height:36px; border:3px solid #f2d6e5; border-top-color:#c02675; border-radius:50%; animation:pl-spin .8s linear infinite; }
          @keyframes pl-spin { to { transform:rotate(360deg); } }
          .pl-retry { border:0; background:#c02675; color:white; padding:12px 20px; border-radius:9px; cursor:pointer; font-weight:700; }

          @media(max-width:1000px) {
            .pl-summary { grid-template-columns:repeat(2,minmax(0,1fr)); }
          }
          @media(max-width:750px) {
            .pl-layout { grid-template-columns:1fr; }
          }
          @media(max-width:600px) {
            .pl-page { padding:24px 14px 40px; }
            .pl-header { flex-direction:column; }
            .pl-summary { grid-template-columns:1fr; }
            .pl-panel { padding:15px; }
          }

          @media print {
            @page { size:A4; margin:13mm; }
            body * { visibility:hidden !important; }
            .pl-print-document, .pl-print-document * { visibility:visible !important; }
            .pl-print-document {
              display:block !important; position:absolute !important;
              left:0 !important; top:0 !important; width:100% !important;
              color:#292638 !important; background:white !important;
              font-family:Arial,sans-serif !important;
            }
            .pl-print-header { border-bottom:3px solid #c02675; padding-bottom:14px; margin-bottom:18px; }
            .pl-print-brand { color:#c02675; font-size:11px; font-weight:800; letter-spacing:2px; margin-bottom:9px; }
            .pl-print-title { font-size:26px; font-weight:800; margin:0 0 6px; }
            .pl-print-meta { font-size:11px; color:#666; margin-top:5px; }
            .pl-print-summary { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; margin-bottom:18px; }
            .pl-print-card { border:1px solid #ddd; border-radius:6px; padding:10px; }
            .pl-print-card small { display:block; color:#666; font-size:9px; margin-bottom:6px; }
            .pl-print-card strong { font-size:11px; overflow-wrap:anywhere; }
            .pl-print-columns { display:grid; grid-template-columns:1fr 1fr; gap:12px; align-items:start; }
            .pl-print-section { border:1px solid #ddd; border-radius:6px; overflow:hidden; }
            .pl-print-section-title { padding:9px; background:#fbedf4 !important; color:#a91d64 !important; font-size:12px; font-weight:800; print-color-adjust:exact; -webkit-print-color-adjust:exact; }
            .pl-print-row { display:flex; justify-content:space-between; gap:8px; padding:6px 8px; border-bottom:1px solid #eee; font-size:9px; break-inside:avoid; }
            .pl-print-row strong { white-space:nowrap; }
            .pl-print-note { margin-top:14px; font-size:9px; color:#777; }
          }
        `}</style>

        <div className="pl-container">
          <header className="pl-header">
            <div>
              <div className="pl-eyebrow">Financial Reports</div>
              <h1 className="pl-title">Profit &amp; Loss</h1>
              <div className="pl-company">{report.company || 'Company financial statement'}</div>
              <div className="pl-date">
                {displayDate(report.from)} – {displayDate(report.to)}
              </div>
            </div>

            <div className="pl-export-wrap">
              <button
                className="pl-export-button"
                type="button"
                onClick={() => setExportOpen(!exportOpen)}
              >
                 Export 
              </button>
              {exportOpen && (
                <div className="pl-export-menu">
                  <button type="button" onClick={downloadPDF}>📄 &nbsp; Download PDF</button>
                  <button type="button" onClick={downloadCSV}>📊 &nbsp; Download CSV</button>
                </div>
              )}
            </div>
          </header>

          <div className="pl-summary">
            <SummaryCard label="Gross Profit" value={report.gross_profit} icon="↗" description="Profit from trading activities" variant="gross" />
            <SummaryCard label="Net Profit" value={report.net_profit} icon="₹" description="Final reported net profit" variant="net" />
            <SummaryCard label="Total Revenue" value={report.total_revenue} icon="＋" description="Reported revenue" variant="revenue" />
            <SummaryCard label="Total Expenses" value={report.total_expenses} icon="−" description="Reported expenses" variant="expense" />
          </div>

          <div className="pl-layout">
            <section className="pl-panel">
              <h2 className="pl-panel-title"><span />Trading Account</h2>
              <ReportSection title="Trading Income" items={tradingIncome} total={report.trading?.total_income} />
              <ReportSection title="Trading Expenses" items={tradingExpense} total={report.trading?.total_expense} />
              <div className="pl-note">
                Opening Stock: <strong>{formatINR(report.trading?.opening_stock)}</strong>
                <br />
                Closing Stock: <strong>{formatINR(report.trading?.closing_stock)}</strong>
              </div>
            </section>

            <section className="pl-panel">
              <h2 className="pl-panel-title"><span />Indirect Account</h2>
              <ReportSection title="Indirect Income" items={indirectIncome} total={report.indirect?.total_income} />
              <ReportSection title="Indirect Expenses" items={indirectExpense} total={report.indirect?.total_expense} />
              <div className="pl-note">
                Gross Profit: <strong>{formatINR(report.gross_profit)}</strong>
                <br />
                Net Profit: <strong>{formatINR(report.net_profit)}</strong>
              </div>
            </section>
          </div>
        </div>
      </main>

      <div className="pl-print-document" style={{ display:'none' }}>
        <div className="pl-print-header">
          <div className="pl-print-brand">CREDIT OS</div>
          <h1 className="pl-print-title">Profit &amp; Loss Statement</h1>
          <strong>{report.company}</strong>
          <div className="pl-print-meta">
            Period: {displayDate(report.from)} – {displayDate(report.to)}
          </div>
        </div>
        <div className="pl-print-summary">
          {[
            ['Gross Profit', report.gross_profit],
            ['Net Profit', report.net_profit],
            ['Total Revenue', report.total_revenue],
            ['Total Expenses', report.total_expenses],
          ].map(([label, value]) => (
            <div className="pl-print-card" key={String(label)}>
              <small>{label}</small>
              <strong>{formatINR(value as number)}</strong>
            </div>
          ))}
        </div>
        <div className="pl-print-columns">
          {[
            ['TRADING INCOME', tradingIncome],
            ['TRADING EXPENSES', tradingExpense],
            ['INDIRECT INCOME', indirectIncome],
            ['INDIRECT EXPENSES', indirectExpense],
          ].map(([title, items]) => (
            <section className="pl-print-section" key={String(title)}>
              <div className="pl-print-section-title">{title}</div>
              {(items as ReportItem[]).map((item, index) => (
                <div key={`${item.name}-${index}`}>
                  <div className="pl-print-row">
                    <span>{item.name}</span>
                    <strong>{formatINR(item.amount)}</strong>
                  </div>
                  {item.children.map((child, childIndex) => (
                    <div className="pl-print-row" key={`${child.name}-${childIndex}`}>
                      <span style={{ paddingLeft:15 }}>{child.name}</span>
                      <strong>{formatINR(child.amount)}</strong>
                    </div>
                  ))}
                </div>
              ))}
            </section>
          ))}
        </div>
        <div className="pl-print-note">
          This statement reflects the data available in the saved financial report.
        </div>
      </div>
    </>
  )
}
