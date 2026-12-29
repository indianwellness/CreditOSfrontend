
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import ClientSelector from '../ClientSelector'
import type { ReactNode } from 'react'

type RawItem = Record<string, unknown>

type ReportItem = {
  name: string
  amount: number | null
  children: ReportItem[]
}

type BalanceSheetData = {
  company?: string
  as_on?: string
  assets?: RawItem[]
  liabilities?: RawItem[]
  total_assets?: number
  total_liabilities?: number
  difference?: number
  profit_loss?: {
    total?: number
    opening?: number
    current_period?: number
  }
}

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'

function getAmount(item: RawItem): number | null {
  const keys = ['amount', 'closing_balance', 'balance', 'value', 'total']

  for (const key of keys) {
    const value = item[key]

    if (typeof value === 'number' && Number.isFinite(value)) {
      return value
    }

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
    .filter(
      (item): item is RawItem =>
        typeof item === 'object' && item !== null
    )
    .map((item) => ({
      name: String(
        item.name ??
        item.group_name ??
        item.ledger_name ??
        item.particulars ??
        'Unnamed item'
      ),
      amount: getAmount(item),
      children: normalizeItems(item.children),
    }))
}

function formatINR(value?: number | null) {
  if (value === undefined || value === null || !Number.isFinite(value)) {
    return '—'
  }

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

function escapeCSV(value: string) {
  return `"${value.replace(/"/g, '""')}"`
}

function flattenItems(
  items: ReportItem[],
  section: string,
  rows: string[][],
  level = 0
) {
  items.forEach((item) => {
    rows.push([
      section,
      `${'  '.repeat(level)}${item.name}`,
      item.amount === null ? '' : String(item.amount),
    ])

    flattenItems(item.children, section, rows, level + 1)
  })

  return rows
}

/* SUMMARY CARD */

function SummaryCard({
  label,
  value,
  icon,
  description,
  variant,
  extra,
}: {
  label: string
  value: number | undefined
  icon: string
  description: string
  variant: 'assets' | 'liabilities' | 'difference'
  extra?: ReactNode
}) {
  return (
    <div className={`bs-summary-card ${variant}`}>
      <div className="bs-card-top">
        <div className="bs-summary-label">{label}</div>

        <div className={`bs-card-icon ${variant}-icon`}>
          {icon}
        </div>
      </div>

      <div className={`bs-summary-value ${variant}-value`}>
        {formatINR(value)}
      </div>

      <div className="bs-card-bottom">
        <span className="bs-card-indicator" />
        {description}
      </div>

      {extra}
    </div>
  )
}

/* EXPANDABLE REPORT ROW */

function ReportRow({
  item,
  level,
}: {
  item: ReportItem
  level: number
}) {
  const [expanded, setExpanded] = useState(true)
  const hasChildren = item.children.length > 0

  return (
    <div className="bs-item">
      <div
        className="bs-item-row"
        style={{ paddingLeft: `${level * 21}px` }}
      >
        <div className="bs-item-name">
          {hasChildren ? (
            <button
              className="bs-expand"
              type="button"
              onClick={() => setExpanded(!expanded)}
              aria-label={expanded ? 'Collapse' : 'Expand'}
            >
              {expanded ? '−' : '+'}
            </button>
          ) : (
            <span className="bs-expand-placeholder" />
          )}

          <span>{item.name}</span>
        </div>

        <span className="bs-item-amount">
          {formatINR(item.amount)}
        </span>
      </div>

      {expanded && hasChildren && (
        <div>
          {item.children.map((child, index) => (
            <ReportRow
              key={`${child.name}-${index}`}
              item={child}
              level={level + 1}
            />
          ))}
        </div>
      )}
    </div>
  )
}

/* ASSETS / LIABILITIES SECTION */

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

  if (!items.length) return null

  return (
    <section className="bs-section">
      <button
        className="bs-section-heading"
        onClick={() => setExpanded(!expanded)}
        type="button"
      >
        <span className="bs-section-title">
          <span className="bs-section-dot" />
          {title}
        </span>

        <span className="bs-section-right">
          {formatINR(total)}
          <span className="bs-chevron">
            {expanded ? '−' : '+'}
          </span>
        </span>
      </button>

      {expanded && (
        <div className="bs-items">
          {items.map((item, index) => (
            <ReportRow
              key={`${item.name}-${index}`}
              item={item}
              level={0}
            />
          ))}
        </div>
      )}

      {expanded && total !== undefined && (
        <div className="bs-total-row">
          <span>Total {title}</span>
          <strong>{formatINR(total)}</strong>
        </div>
      )}
    </section>
  )
}

/* PRINT-ONLY ROWS */

function PrintRows({
  items,
  level = 0,
}: {
  items: ReportItem[]
  level?: number
}) {
  return (
    <>
      {items.map((item, index) => (
        <div key={`${item.name}-${index}`}>
          <div className="bs-print-row">
            <span style={{ paddingLeft: `${level * 15}px` }}>
              {item.name}
            </span>
            <strong>{formatINR(item.amount)}</strong>
          </div>

          {item.children.length > 0 && (
            <PrintRows
              items={item.children}
              level={level + 1}
            />
          )}
        </div>
      ))}
    </>
  )
}

export default function BalanceSheet() {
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

  const [report, setReport] = useState<BalanceSheetData | null>(null)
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
          `${API_BASE_URL}/api/financial/balance-sheet?company_id=${encodeURIComponent(companyId)}`,
          { credentials: 'include',
            signal: controller.signal 
          }
        )

        const result = await response.json()

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || 'Unable to fetch Balance Sheet.'
          )
        }

        const actualReport = result?.data?.data

        if (!actualReport) {
          throw new Error('Balance Sheet data was not found.')
        }

        setReport(actualReport as BalanceSheetData)
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return
        }

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load the report.'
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

  const assets = useMemo(
    () => normalizeItems(report?.assets),
    [report]
  )

  const liabilities = useMemo(
    () => normalizeItems(report?.liabilities),
    [report]
  )

  const totalAssets = report?.total_assets
  const totalLiabilities = report?.total_liabilities

  const difference =
    report?.difference ??
    (
      totalAssets !== undefined &&
      totalLiabilities !== undefined
        ? totalAssets - totalLiabilities
        : undefined
    )

  const profitLoss = report?.profit_loss

  function downloadCSV() {
    if (!report) return

    const rows: string[][] = [
      ['Balance Sheet'],
      ['Company', report.company || ''],
      ['As on', report.as_on || ''],
      [],
      ['Section', 'Particulars', 'Amount (INR)'],
    ]

    flattenItems(assets, 'Assets', rows)
    flattenItems(liabilities, 'Liabilities', rows)

    rows.push(
      [],
      ['Summary', 'Total Assets', String(totalAssets ?? '')],
      ['Summary', 'Total Liabilities', String(totalLiabilities ?? '')],
      ['Summary', 'Difference', String(difference ?? '')],
      ['Profit & Loss', 'Opening', String(profitLoss?.opening ?? '')],
      ['Profit & Loss', 'Current Period', String(profitLoss?.current_period ?? '')],
      ['Profit & Loss', 'Total', String(profitLoss?.total ?? '')]
    )

    const csv = rows
      .map((row) => row.map(escapeCSV).join(','))
      .join('\n')

    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = 'Balance-Sheet.csv'
    link.click()

    URL.revokeObjectURL(url)
    setExportOpen(false)
  }

  function downloadPDF() {
    setExportOpen(false)
    window.print()
  }

  /* SHOW CLIENT SELECTION WHEN NO CLIENT IS IN THE URL */

  if (!companyId) {
    return (
      <div className="bs-message">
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
      <div className="bs-message">
        <div className="bs-loader" />
        <h3>Loading Balance Sheet</h3>
        <p>Please wait while we retrieve your financial data.</p>
      </div>
    )
  }

  if (error || !report) {
    return (
      <div className="bs-message">
        <h3>Unable to load Balance Sheet</h3>
        <p>{error || 'No report data is available.'}</p>

        <ClientSelector
          value={companyId}
          onChange={handleCompanyChange}
        />

        <button
          className="bs-primary-button"
          onClick={() => window.location.reload()}
        >
          Try again
        </button>
      </div>
    )
  }

  return (
    <>
      <main className="bs-page">
        <style>{`
          .bs-page {
            width: 100%;
            min-height: 100vh;
            padding: 38px 24px 55px;
            background: #f1eff4;
            color: #292638;
            font-family: inherit;
            box-sizing: border-box;
          }

          .bs-page * {
            box-sizing: border-box;
          }

          .bs-container {
            width: 100%;
            max-width: 1250px;
            margin: 0 auto;
          }

          .bs-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 20px;
            margin-bottom: 30px;
          }

          .bs-eyebrow {
            color: #c02675;
            font-size: 12px;
            font-weight: 800;
            letter-spacing: 1.7px;
            text-transform: uppercase;
            margin-bottom: 10px;
          }

          .bs-heading {
            font-size: clamp(29px, 3vw, 37px);
            font-weight: 800;
            letter-spacing: -1.2px;
            margin: 0 0 9px;
            color: #292638;
          }

          .bs-company {
            color: #565365;
            font-size: 15px;
            font-weight: 650;
          }

          .bs-date {
            color: #777487;
            font-size: 14px;
            margin-top: 8px;
          }

          .bs-export-wrap {
            position: relative;
            z-index: 20;
          }

          .bs-export-button {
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
            box-shadow: 0 5px 14px rgba(192, 38, 117, .2);
            transition: .2s ease;
          }

          .bs-export-button:hover {
            background: #a91d64;
            transform: translateY(-2px);
          }

          .bs-export-menu {
            position: absolute;
            right: 0;
            top: calc(100% + 9px);
            width: 195px;
            background: white;
            border: 1px solid #e6e2eb;
            border-radius: 12px;
            padding: 6px;
            box-shadow: 0 12px 30px rgba(30, 25, 45, .15);
          }

          .bs-export-menu button {
            display: flex;
            align-items: center;
            gap: 10px;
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

          .bs-export-menu button:hover {
            background: #fbedf4;
            color: #a91d64;
          }

          .bs-summary {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 18px;
            margin-bottom: 25px;
          }

          .bs-summary-card {
            position: relative;
            background: #fff;
            border: 2px solid #e5e1ea;
            border-radius: 16px;
            padding: 23px;
            min-height: 160px;
            box-shadow: 0 5px 18px rgba(40, 30, 60, .045);
            transition:
              border-color .22s ease,
              transform .22s ease,
              box-shadow .22s ease;
          }

          .bs-page .bs-summary-card {
            border: 2px solid #e5e1ea;
            transition: border-color .25s ease, box-shadow .25s ease,
              transform .25s ease;
          }

          .bs-page .bs-summary-card:hover {
            border-color: #c02675;
            transform: translateY(-4px);
            box-shadow: 0 12px 25px rgba(192, 38, 117, .16);
          }

          .bs-page .bs-panel:hover,
          .bs-page .bs-profit-panel:hover,
          .bs-page .bs-section:hover,
          .bs-page .bs-profit-item:hover {
            border-color: #e5e1ea;
            transform: none;
            box-shadow: 0 5px 18px rgba(40, 30, 60, .04);
          }

          .bs-card-top {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 18px;
          }

          .bs-summary-label {
            color: #666276;
            font-size: 14px;
            font-weight: 700;
          }

          .bs-card-icon {
            width: 41px;
            height: 41px;
            display: grid;
            place-items: center;
            border-radius: 12px;
            font-size: 21px;
            font-weight: 800;
          }

          .assets-icon {
            color: #b52270;
            background: #fceaf3;
          }

          .liabilities-icon {
            color: #7555b5;
            background: #f0ebfa;
          }

          .difference-icon {
            color: #b54747;
            background: #fff0f0;
          }

          .bs-summary-value {
            font-size: clamp(20px, 2vw, 26px);
            font-weight: 850;
            letter-spacing: -.7px;
            color: #292638;
            overflow-wrap: anywhere;
            font-variant-numeric: tabular-nums;
          }

          .difference-value {
            color: #c24141;
          }

          .bs-card-bottom {
            display: flex;
            align-items: center;
            gap: 9px;
            color: #858194;
            font-size: 12px;
            margin-top: 16px;
          }

          .bs-card-indicator {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: #c02675;
            flex-shrink: 0;
          }

          .difference .bs-card-indicator {
            background: #c24141;
          }

          .bs-difference-note {
            color: #a34a55;
            font-size: 12px;
            line-height: 1.5;
            margin: 10px 0 0;
          }

          .bs-content {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 20px;
            align-items: start;
          }

          .bs-panel {
            background: #fff;
            border: 1px solid #e5e1ea;
            border-radius: 16px;
            padding: 22px;
            min-width: 0;
            box-shadow: 0 5px 18px rgba(40, 30, 60, .04);
          }

          .bs-panel-heading {
            font-size: 19px;
            font-weight: 800;
            margin: 0 0 20px;
            display: flex;
            align-items: center;
            gap: 11px;
          }

          .bs-panel-heading span {
            width: 10px;
            height: 10px;
            border-radius: 50%;
            background: #c02675;
          }

          .bs-section {
            border: 1px solid #eae6ed;
            border-radius: 12px;
            overflow: hidden;
            margin-bottom: 14px;
          }

          .bs-section-heading {
            width: 100%;
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 12px;
            border: 0;
            background: #f8f4f7;
            padding: 15px;
            cursor: pointer;
            text-align: left;
            color: #343242;
            font-size: 14px;
            font-weight: 800;
          }

          .bs-section-title,
          .bs-section-right {
            display: flex;
            align-items: center;
            gap: 10px;
          }

          .bs-section-right {
            white-space: nowrap;
          }

          .bs-section-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: #c02675;
            flex-shrink: 0;
          }

          .bs-chevron {
            color: #c02675;
            font-size: 19px;
            margin-left: 5px;
          }

          .bs-items {
            padding: 6px 12px;
          }

          .bs-item-row {
            min-height: 44px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            border-bottom: 1px solid #efedf1;
            font-size: 13px;
          }

          .bs-item-name {
            display: flex;
            align-items: center;
            gap: 9px;
            min-width: 0;
            color: #565365;
          }

          .bs-item-name > span:last-child {
            overflow-wrap: anywhere;
          }

          .bs-expand {
            width: 21px;
            height: 21px;
            border: 1px solid #e9c5d9;
            border-radius: 6px;
            background: #fff7fb;
            color: #c02675;
            cursor: pointer;
            flex-shrink: 0;
            font-size: 15px;
          }

          .bs-expand-placeholder {
            width: 21px;
            flex-shrink: 0;
          }

          .bs-item-amount {
            color: #343242;
            font-weight: 700;
            white-space: nowrap;
            font-variant-numeric: tabular-nums;
          }

          .bs-total-row {
            display: flex;
            justify-content: space-between;
            gap: 10px;
            padding: 15px;
            background: #fff5fa;
            color: #a91d64;
            font-size: 14px;
            font-weight: 800;
          }

          .bs-profit-panel {
            margin-top: 22px;
            background: #fff;
            border: 1px solid #e5e1ea;
            border-radius: 16px;
            padding: 24px;
            box-shadow: 0 5px 18px rgba(40, 30, 60, .04);
          }

          .bs-profit-heading {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 20px;
            margin-bottom: 20px;
          }

          .bs-profit-title {
            display: flex;
            align-items: center;
            gap: 12px;
            font-size: 20px;
            font-weight: 850;
            margin: 0;
          }

          .bs-profit-title span {
            display: grid;
            place-items: center;
            width: 42px;
            height: 42px;
            border-radius: 12px;
            background: #e8f7f1;
            color: #16836b;
            font-size: 19px;
          }

          .bs-profit-total {
            color: #16836b;
            font-size: 25px;
            font-weight: 850;
            font-variant-numeric: tabular-nums;
            text-align: right;
          }

          .bs-profit-subtitle {
            color: #858194;
            font-size: 12px;
            margin-top: 5px;
            text-align: right;
          }

          .bs-profit-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 15px;
          }

          .bs-profit-item {
            padding: 19px;
            background: #f7f5f8;
            border: 1px solid #eae6ed;
            border-radius: 13px;
          }

          .bs-profit-item-label {
            color: #777487;
            font-size: 13px;
            font-weight: 650;
            margin-bottom: 10px;
          }

          .bs-profit-item-value {
            color: #343242;
            font-size: 20px;
            font-weight: 800;
            font-variant-numeric: tabular-nums;
            overflow-wrap: anywhere;
          }

          .bs-message {
            min-height: 55vh;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            text-align: center;
            color: #777487;
            padding: 25px;
          }

          .bs-message h3 {
            color: #292638;
          }

          .bs-primary-button {
            border: 0;
            background: #c02675;
            color: white;
            padding: 12px 20px;
            border-radius: 9px;
            cursor: pointer;
            font-weight: 700;
          }

          .bs-loader {
            width: 36px;
            height: 36px;
            border: 3px solid #f2d6e5;
            border-top-color: #c02675;
            border-radius: 50%;
            animation: bs-spin .8s linear infinite;
          }

          @keyframes bs-spin {
            to { transform: rotate(360deg); }
          }

          .bs-print-document {
            display: none;
          }

          @media (max-width: 900px) {
            .bs-content {
              grid-template-columns: 1fr;
            }

            .bs-summary {
              grid-template-columns: repeat(2, minmax(0, 1fr));
            }
          }

          @media (max-width: 600px) {
            .bs-page {
              padding: 24px 14px 40px;
            }

            .bs-header {
              flex-direction: column;
            }

            .bs-summary {
              grid-template-columns: 1fr;
              gap: 13px;
            }

            .bs-summary-card {
              padding: 20px;
              min-height: 140px;
            }

            .bs-panel,
            .bs-profit-panel {
              padding: 15px;
            }

            .bs-profit-heading {
              align-items: flex-start;
              flex-direction: column;
            }

            .bs-profit-total,
            .bs-profit-subtitle {
              text-align: left;
            }

            .bs-profit-grid {
              grid-template-columns: 1fr;
            }

            .bs-item-row {
              font-size: 12px;
            }
          }

          @media print {
            @page {
              size: A4;
              margin: 13mm;
            }

            html,
            body {
              margin: 0 !important;
              padding: 0 !important;
              background: white !important;
            }

            body * {
              visibility: hidden !important;
            }

            .bs-print-document,
            .bs-print-document * {
              visibility: visible !important;
            }

            .bs-print-document {
              display: block !important;
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              color: #292638 !important;
              background: white !important;
              font-family: Arial, sans-serif !important;
            }

            .bs-print-header {
              border-bottom: 3px solid #c02675;
              padding-bottom: 15px;
              margin-bottom: 20px;
            }

            .bs-print-brand {
              color: #c02675;
              font-size: 11px;
              font-weight: 800;
              letter-spacing: 2px;
              margin-bottom: 10px;
            }

            .bs-print-title {
              font-size: 27px;
              font-weight: 800;
              margin: 0 0 7px;
            }

            .bs-print-company {
              font-size: 14px;
              font-weight: 700;
              margin-bottom: 5px;
            }

            .bs-print-date {
              font-size: 11px;
              color: #666;
            }

            .bs-print-summary {
              display: grid;
              grid-template-columns: repeat(3, 1fr);
              gap: 10px;
              margin-bottom: 22px;
            }

            .bs-print-summary-card {
              border: 1px solid #ded9e1;
              border-radius: 7px;
              padding: 12px 9px;
              min-width: 0;
            }

            .bs-print-summary-label {
              color: #666;
              font-size: 10px;
              margin-bottom: 8px;
            }

            .bs-print-summary-value {
              font-size: 13px;
              font-weight: 800;
              overflow-wrap: anywhere;
            }

            .bs-print-columns {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 15px;
              align-items: start;
            }

            .bs-print-section {
              border: 1px solid #ded9e1;
              border-radius: 7px;
              overflow: hidden;
              break-inside: auto;
            }

            .bs-print-section-title {
              background: #fbedf4 !important;
              color: #a91d64 !important;
              font-size: 13px;
              font-weight: 800;
              padding: 10px;
              print-color-adjust: exact;
              -webkit-print-color-adjust: exact;
            }

            .bs-print-row {
              display: flex;
              justify-content: space-between;
              gap: 8px;
              padding: 7px 9px;
              border-bottom: 1px solid #eee;
              font-size: 9px;
              line-height: 1.4;
              break-inside: avoid;
            }

            .bs-print-row span {
              overflow-wrap: anywhere;
            }

            .bs-print-row strong {
              white-space: nowrap;
              text-align: right;
            }

            .bs-print-total {
              display: flex;
              justify-content: space-between;
              gap: 8px;
              background: #fff5fa !important;
              color: #a91d64 !important;
              padding: 10px;
              font-size: 10px;
              font-weight: 800;
              print-color-adjust: exact;
              -webkit-print-color-adjust: exact;
            }

            .bs-print-profit {
              margin-top: 18px;
              border: 1px solid #ded9e1;
              border-radius: 7px;
              overflow: hidden;
              break-inside: avoid;
            }

            .bs-print-profit-title {
              background: #f1f8f5 !important;
              color: #16836b !important;
              padding: 10px;
              font-size: 13px;
              font-weight: 800;
              print-color-adjust: exact;
              -webkit-print-color-adjust: exact;
            }

            .bs-print-profit-grid {
              display: grid;
              grid-template-columns: repeat(3, 1fr);
            }

            .bs-print-profit-item {
              padding: 11px;
              border-right: 1px solid #eee;
            }

            .bs-print-profit-item:last-child {
              border-right: 0;
            }

            .bs-print-profit-label {
              color: #666;
              font-size: 9px;
              margin-bottom: 6px;
            }

            .bs-print-profit-value {
              font-size: 11px;
              font-weight: 800;
              overflow-wrap: anywhere;
            }

            .bs-print-note {
              color: #777;
              font-size: 9px;
              margin-top: 16px;
              border-top: 1px solid #ddd;
              padding-top: 8px;
            }
          }
        `}</style>

        <div className="bs-container">
          <div style={{ marginBottom: 22 }}>
            <ClientSelector
              value={companyId}
              onChange={handleCompanyChange}
            />
          </div>

          <header className="bs-header">
            <div>
              <div className="bs-eyebrow">
                Financial Reports
              </div>

              <h1 className="bs-heading">
                Balance Sheet
              </h1>

              <div className="bs-company">
                {report.company || 'Company financial statement'}
              </div>

              <div className="bs-date">
                As on {displayDate(report.as_on)}
              </div>
            </div>

            <div className="bs-export-wrap">
              <button
                className="bs-export-button"
                onClick={() => setExportOpen(!exportOpen)}
                type="button"
              >
                Export
              </button>

              {exportOpen && (
                <div className="bs-export-menu">
                  <button onClick={downloadPDF} type="button">
                    📄 &nbsp; Download PDF
                  </button>

                  <button onClick={downloadCSV} type="button">
                    📊 &nbsp; Download CSV
                  </button>
                </div>
              )}
            </div>
          </header>

          <div className="bs-summary">
            <SummaryCard
              label="Total Assets"
              value={totalAssets}
              icon="↗"
              description="Total recorded assets"
              variant="assets"
            />

            <SummaryCard
              label="Total Liabilities"
              value={totalLiabilities}
              icon="↙"
              description="Total recorded liabilities"
              variant="liabilities"
            />

            <SummaryCard
              label="Difference"
              value={difference}
              icon="!"
              description="Assets minus liabilities"
              variant="difference"
              extra={
                <p className="bs-difference-note">
                  A non-zero amount indicates that total assets
                  and total liabilities do not match.
                </p>
              }
            />
          </div>

          <div className="bs-content">
            <section className="bs-panel">
              <h2 className="bs-panel-heading">
                <span />
                Assets
              </h2>

              <ReportSection
                title="Assets"
                items={assets}
                total={totalAssets}
              />

              {!assets.length && (
                <p>No asset entries were returned by the report.</p>
              )}
            </section>

            <section className="bs-panel">
              <h2 className="bs-panel-heading">
                <span />
                Liabilities
              </h2>

              <ReportSection
                title="Liabilities"
                items={liabilities}
                total={totalLiabilities}
              />

              {!liabilities.length && (
                <p>No liability entries were returned by the report.</p>
              )}
            </section>
          </div>

          {profitLoss && (
            <section className="bs-profit-panel">
              <div className="bs-profit-heading">
                <h2 className="bs-profit-title">
                  <span>₹</span>
                  Profit &amp; Loss
                </h2>

                <div>
                  <div className="bs-profit-total">
                    {formatINR(profitLoss.total)}
                  </div>

                  <div className="bs-profit-subtitle">
                    Total Profit &amp; Loss
                  </div>
                </div>
              </div>

              <div className="bs-profit-grid">
                <div className="bs-profit-item">
                  <div className="bs-profit-item-label">
                    Opening Profit &amp; Loss
                  </div>

                  <div className="bs-profit-item-value">
                    {formatINR(profitLoss.opening)}
                  </div>
                </div>

                <div className="bs-profit-item">
                  <div className="bs-profit-item-label">
                    Current Period Profit &amp; Loss
                  </div>

                  <div className="bs-profit-item-value">
                    {formatINR(profitLoss.current_period)}
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>

      <div className="bs-print-document">
        <div className="bs-print-header">
          <div className="bs-print-brand">CREDIT OS</div>

          <h1 className="bs-print-title">
            Balance Sheet
          </h1>

          <div className="bs-print-company">
            {report.company || 'Company financial statement'}
          </div>

          <div className="bs-print-date">
            Statement as on {displayDate(report.as_on)}
          </div>
        </div>

        <div className="bs-print-summary">
          <div className="bs-print-summary-card">
            <div className="bs-print-summary-label">
              Total Assets
            </div>
            <div className="bs-print-summary-value">
              {formatINR(totalAssets)}
            </div>
          </div>

          <div className="bs-print-summary-card">
            <div className="bs-print-summary-label">
              Total Liabilities
            </div>
            <div className="bs-print-summary-value">
              {formatINR(totalLiabilities)}
            </div>
          </div>

          <div className="bs-print-summary-card">
            <div className="bs-print-summary-label">
              Difference
            </div>
            <div className="bs-print-summary-value">
              {formatINR(difference)}
            </div>
          </div>
        </div>

        <div className="bs-print-columns">
          <section className="bs-print-section">
            <div className="bs-print-section-title">
              ASSETS
            </div>

            <PrintRows items={assets} />

            <div className="bs-print-total">
              <span>Total Assets</span>
              <strong>{formatINR(totalAssets)}</strong>
            </div>
          </section>

          <section className="bs-print-section">
            <div className="bs-print-section-title">
              LIABILITIES
            </div>

            <PrintRows items={liabilities} />

            <div className="bs-print-total">
              <span>Total Liabilities</span>
              <strong>{formatINR(totalLiabilities)}</strong>
            </div>
          </section>
        </div>

        {profitLoss && (
          <section className="bs-print-profit">
            <div className="bs-print-profit-title">
              PROFIT &amp; LOSS SUMMARY
            </div>

            <div className="bs-print-profit-grid">
              <div className="bs-print-profit-item">
                <div className="bs-print-profit-label">
                  Opening Profit &amp; Loss
                </div>
                <div className="bs-print-profit-value">
                  {formatINR(profitLoss.opening)}
                </div>
              </div>

              <div className="bs-print-profit-item">
                <div className="bs-print-profit-label">
                  Current Period Profit &amp; Loss
                </div>
                <div className="bs-print-profit-value">
                  {formatINR(profitLoss.current_period)}
                </div>
              </div>

              <div className="bs-print-profit-item">
                <div className="bs-print-profit-label">
                  Total Profit &amp; Loss
                </div>
                <div className="bs-print-profit-value">
                  {formatINR(profitLoss.total)}
                </div>
              </div>
            </div>
          </section>
        )}

        <div className="bs-print-note">
          Difference is calculated as Total Assets minus Total Liabilities.
          This statement reflects the data available in the saved financial report.
        </div>
      </div>
    </>
  )
}
