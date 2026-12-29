import { useEffect, useState } from 'react'
import {
  Btn,
  Cards,
  CountUp,
  Cta,
  Dash,
  Hero,
  Section,
  Steps
} from '../components'
import { L, O } from '../paths'
import { Link } from 'react-router-dom'

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'

type Company = {
  id: number | string
  company_name: string
}

type Metrics = {
  revenue: string
  expenses: string
  netProfit: string
  assets: string
  liabilities: string
  cash: string
}

const initialMetrics: Metrics = {
  revenue: 'Loading...',
  expenses: 'Loading...',
  netProfit: 'Loading...',
  assets: 'Loading...',
  liabilities: 'Loading...',
  cash: 'Loading...'
}

const lockedMetrics: Metrics = {
  revenue: '—',
  expenses: '—',
  netProfit: '—',
  assets: '—',
  liabilities: '—',
  cash: '—'
}

function formatAmount(value: number | null | undefined): string {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(Number(value))
  ) {
    return 'Not available'
  }

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format(Number(value))
}

export default function Health() {
  const [companies, setCompanies] = useState<Company[]>([])
  const [selectedCompanyId, setSelectedCompanyId] = useState('')
  const [companyLoading, setCompanyLoading] = useState(true)

  const [metrics, setMetrics] = useState<Metrics>(initialMetrics)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState('')

  // Authentication state
  const [authStatus, setAuthStatus] = useState<
    'checking' | 'guest' | 'authenticated' | 'error'
  >('checking')

  const isLoggedIn = authStatus === 'authenticated'
  const isGuest = authStatus === 'guest'

  // Step 1: Check login session
  useEffect(() => {
    const controller = new AbortController()

    async function checkAuth() {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/auth/me`,
          {
            credentials: 'include',
            signal: controller.signal
          }
        )

        if (response.status === 401) {
          setAuthStatus('guest')
          setLoading(false)
          setCompanyLoading(false)
          return
        }

        const result = await response.json()

        if (!response.ok) {
          throw new Error(
            result.message || 'Unable to check session'
          )
        }

        if (result.success === true) {
          setAuthStatus('authenticated')
        } else {
          setAuthStatus('guest')
          setLoading(false)
          setCompanyLoading(false)
        }
      } catch (err) {
        if (
          err instanceof Error &&
          err.name === 'AbortError'
        ) return

        console.error('Session check failed:', err)
        setAuthStatus('error')
        setLoading(false)
        setCompanyLoading(false)
      }
    }

    void checkAuth()

    return () => controller.abort()
  }, [])

  // Step 2: Fetch companies only after login
  useEffect(() => {
    if (!isLoggedIn) return

    const controller = new AbortController()

    async function loadCompanies() {
      try {
        setCompanyLoading(true)
        setError('')

        const response = await fetch(
          `${API_BASE_URL}/api/companies`,
          {
            credentials: 'include',
            signal: controller.signal
          }
        )

        const result = await response.json()

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || 'Unable to fetch companies'
          )
        }

        const availableCompanies: Company[] =
          result.companies || []

        setCompanies(availableCompanies)

        if (availableCompanies.length > 0) {
          setSelectedCompanyId(
            String(availableCompanies[0].id)
          )
        } else {
          setError('No companies found.')
          setMetrics(initialMetrics)
          setLoading(false)
        }
      } catch (err) {
        if (
          err instanceof Error &&
          err.name === 'AbortError'
        ) return

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load companies'
        )

        setLoading(false)
      } finally {
        if (!controller.signal.aborted) {
          setCompanyLoading(false)
        }
      }
    }

    void loadCompanies()

    return () => controller.abort()
  }, [isLoggedIn])

  // Step 3: Fetch financial reports only after login
  // and company selection
  useEffect(() => {
    if (!isLoggedIn || !selectedCompanyId) return

    const controller = new AbortController()

    async function loadFinancialReports() {
      try {
        setLoading(true)
        setError('')
        setLastUpdated('')
        setMetrics(initialMetrics)

        const companyQuery =
          `company_id=${encodeURIComponent(selectedCompanyId)}`

        const urls = [
          `${API_BASE_URL}/api/financial/balance-sheet?${companyQuery}`,
          `${API_BASE_URL}/api/financial/profit-loss?${companyQuery}`,
          `${API_BASE_URL}/api/financial/cash-flow?${companyQuery}`
        ]

        const responses = await Promise.all(
          urls.map(async url => {
            const response = await fetch(url, {
              credentials: 'include',
              signal: controller.signal
            })

            const result = await response.json()

            if (!response.ok || !result.success) {
              throw new Error(
                result.message ||
                'Unable to fetch financial reports'
              )
            }

            return result
          })
        )

        if (controller.signal.aborted) return

        const [
          balanceSheetResponse,
          profitLossResponse,
          cashFlowResponse
        ] = responses

        const balanceSheet =
          balanceSheetResponse.data?.data ?? {}

        const profitLoss =
          profitLossResponse.data?.data ?? {}

        const cashFlow =
          cashFlowResponse.data?.data ?? {}

        setMetrics({
          revenue: formatAmount(
            profitLoss.total_revenue
          ),
          expenses: formatAmount(
            profitLoss.total_expenses
          ),
          netProfit: formatAmount(
            profitLoss.net_profit
          ),
          assets: formatAmount(
            balanceSheet.total_assets
          ),
          liabilities: formatAmount(
            balanceSheet.total_liabilities
          ),
          cash: formatAmount(
            cashFlow.closing
          )
        })

        const dates = responses
          .map(report => report.fetched_at)
          .filter(Boolean)
          .map(date => new Date(date).getTime())
          .filter(date => Number.isFinite(date))

        if (dates.length > 0) {
          setLastUpdated(
            new Date(Math.max(...dates))
              .toLocaleString('en-IN')
          )
        }
      } catch (err) {
        if (
          err instanceof Error &&
          err.name === 'AbortError'
        ) return

        console.error('Financial report error:', err)

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load financial reports'
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadFinancialReports()

    return () => controller.abort()
  }, [isLoggedIn, selectedCompanyId])

  const displayMetrics = isGuest
    ? lockedMetrics
    : metrics

  const kp: [string, string, string][] = [
    ['Revenue', displayMetrics.revenue, 'Profit & Loss'],
    ['Expenses', displayMetrics.expenses, 'Profit & Loss'],
    ['Net Profit', displayMetrics.netProfit, 'Profit & Loss'],
    ['Total Assets', displayMetrics.assets, 'Balance Sheet'],
    ['Total Liabilities', displayMetrics.liabilities, 'Balance Sheet'],
    ['Cash Position', displayMetrics.cash, 'Cash Flow']
  ]

  const reports = [
    {
      icon: '◫',
      title: 'Balance Sheet',
      description: 'Assets, liabilities and equity',
      tag: 'FINANCIAL POSITION',
      path: '/financial-reports/balance-sheet'
    },
    {
      icon: '▥',
      title: 'Profit & Loss',
      description: 'Revenue, expenses and profitability',
      tag: 'BUSINESS PERFORMANCE',
      path: '/financial-reports/profit-loss'
    },
    {
      icon: '◉',
      title: 'Cash Flow',
      description: 'Cash movement and liquidity',
      tag: 'CASH MOVEMENT',
      path: '/financial-reports/cash-flow'
    }
  ]

  return (
    <>
      <Hero
        tag="MSME Financial Health"
        title="Understand Your Business Financial Health."
        text="See your business revenue, expenses, assets, liabilities and cash position using your stored financial reports."
        a={['Get Started', '#overview']}
        b={['Explore Loans', L]}
        visual={
          <Dash
            title="Financial overview"
            kpis={[
              ['Revenue', displayMetrics.revenue],
              ['Expenses', displayMetrics.expenses],
              ['Net Profit', displayMetrics.netProfit]
            ]}
          />
        }
      />

      <Section
        id="overview"
        title="Financial overview"
        sub={
          isGuest
            ? 'Sign in to access your financial information.'
            : 'Financial figures retrieved from your saved company reports.'
        }
      >
        {/* GUEST LOGIN BANNER */}
        {isGuest && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '24px',
              padding: '26px 30px',
              marginBottom: '28px',
              background: '#FBEAF2',
              border: '1px solid #E8BDD0',
              borderRadius: '16px'
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '18px'
              }}
            >
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  minWidth: '56px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: '#FFFFFF',
                  color: '#8E2A4D',
                  borderRadius: '14px'
                }}
              >
                <svg
                  width="26"
                  height="26"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect
                    x="5"
                    y="10"
                    width="14"
                    height="11"
                    rx="2"
                  />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                  <path d="M12 14v3" />
                </svg>
              </div>

              <div>
                <h3
                  style={{
                    margin: '0 0 6px',
                    fontSize: '20px',
                    color: '#18212F'
                  }}
                >
                  Unlock your financial overview
                </h3>

                <p
                  style={{
                    margin: 0,
                    fontSize: '15px',
                    color: '#687780'
                  }}
                >
                  Log in or register to select a company
                  and access its financial statements.
                </p>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                gap: '12px',
                flexWrap: 'wrap'
              }}
            >
              <Link
                to="/login"
                className="btn p"
              >
                Login
              </Link>

              <Link
                to="/register/business"
                className="btn s"
              >
                Register
              </Link>
            </div>
          </div>
        )}

        {/* SESSION CHECKING */}
        {authStatus === 'checking' && (
          <p>Checking your session...</p>
        )}

        {/* SESSION ERROR */}
        {authStatus === 'error' && (
          <div
            style={{
              padding: '18px',
              marginBottom: '20px',
              borderRadius: '10px',
              background: '#FFF1F2',
              color: '#B42318'
            }}
          >
            Unable to verify your session.
            Please refresh and try again.
          </div>
        )}

        {/* COMPANY SELECTOR — LOGGED-IN USERS ONLY */}
        {isLoggedIn && (
          <div style={{ marginBottom: '20px' }}>
            <label
              htmlFor="company-select"
              style={{
                display: 'block',
                marginBottom: '8px',
                fontWeight: 600
              }}
            >
              Select Company
            </label>

            <select
              id="company-select"
              value={selectedCompanyId}
              onChange={e =>
                setSelectedCompanyId(e.target.value)
              }
              disabled={
                companyLoading ||
                companies.length === 0
              }
              style={{
                padding: '10px',
                width: '100%',
                maxWidth: '400px',
                borderRadius: '8px',
                border: '1px solid #ccc',
                fontSize: '14px'
              }}
            >
              {companyLoading && (
                <option value="">
                  Loading companies...
                </option>
              )}

              {!companyLoading &&
                companies.length === 0 && (
                  <option value="">
                    No companies available
                  </option>
                )}

              {companies.map(company => (
                <option
                  key={company.id}
                  value={String(company.id)}
                >
                  {company.company_name}
                </option>
              ))}
            </select>
          </div>
        )}

        {isLoggedIn && loading && (
          <p>Loading financial reports...</p>
        )}

        {isLoggedIn && error && (
          <p style={{ color: '#B42318' }}>
            Unable to load financial data: {error}
          </p>
        )}

        {/* FINANCIAL SUMMARY CARDS */}
        <div className="grid c3">
          {kp.map(([label, value, report]) => (
            <div
              className="card"
              key={label}
              style={
                isGuest
                  ? { background: '#FCFAFB' }
                  : undefined
              }
            >
              <small style={{ color: '#4A5565' }}>
                {label}
              </small>

              <div
                style={{
                  font:
                    "700 28px 'Bricolage Grotesque',sans-serif",
                  margin: '6px 0',
                  color: isGuest
                    ? '#9CA3AF'
                    : '#18212F'
                }}
              >
                {isGuest ? (
                  value
                ) : (
                  <CountUp value={value} />
                )}
              </div>

              <span
                className="tag"
                style={{
                  background:
                    report === 'Profit & Loss'
                      ? '#E5F0FF'
                      : report === 'Balance Sheet'
                        ? '#E3F5EC'
                        : '#FFF0DF',
                  color:
                    report === 'Profit & Loss'
                      ? '#245DA8'
                      : report === 'Balance Sheet'
                        ? '#23734D'
                        : '#A65B16'
                }}
              >
                {report}
              </span>

              {isGuest && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    marginTop: '12px',
                    color: '#8E2A4D',
                    fontSize: '12px',
                    fontWeight: 600
                  }}
                >
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect
                      x="5"
                      y="10"
                      width="14"
                      height="11"
                      rx="2"
                    />
                    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                  </svg>

                  Login required
                </div>
              )}
            </div>
          ))}
        </div>

        {isLoggedIn && lastUpdated && (
          <p
            style={{
              color: '#687780',
              fontSize: '13px',
              marginTop: '16px'
            }}
          >
            Last updated: {lastUpdated}
          </p>
        )}
      </Section>

      <Section
        tint
        title="Financial insights"
        sub="Understand different areas of financial performance."
      >
        <Cards
          items={[
            {
              t: 'Liquidity',
              d: 'Can the business meet short-term obligations?'
            },
            {
              t: 'Profitability',
              d: 'How much of revenue becomes profit?'
            },
            {
              t: 'Leverage',
              d: 'How much of the business is funded by debt?'
            },
            {
              t: 'Working Capital',
              d: 'Is enough cash available for daily operations?'
            },
            {
              t: 'Cash Flow',
              d: 'How cash moves in and out each period.'
            }
          ]}
        />
      </Section>

      <Section
        title="Financial Reports"
        sub="Your business financial statements, all in one place."
      >
        <div
          style={{
            width: '100%',
            marginTop: '28px',
            display: 'flex',
            flexDirection: 'column',
            gap: '18px'
          }}
        >
          {reports.map(report => (
            <div
              key={report.title}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '24px',
                width: '100%',
                minHeight: '125px',
                padding: '26px 32px',
                boxSizing: 'border-box',
                background: '#FFFFFF',
                border: '1px solid #F0E4EB',
                borderRadius: '16px',
                boxShadow:
                  '0 4px 16px rgba(80, 25, 55, 0.045)',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={e => {
                e.currentTarget.style.borderColor =
                  '#D98AB4'
                e.currentTarget.style.transform =
                  'translateY(-3px)'
                e.currentTarget.style.boxShadow =
                  '0 9px 24px rgba(192, 38, 120, 0.10)'
              }}
              onMouseLeave={e => {
                e.currentTarget.style.borderColor =
                  '#F0E4EB'
                e.currentTarget.style.transform =
                  'translateY(0)'
                e.currentTarget.style.boxShadow =
                  '0 4px 16px rgba(80, 25, 55, 0.045)'
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '24px',
                  minWidth: 0
                }}
              >
                <div
                  style={{
                    width: '68px',
                    height: '68px',
                    minWidth: '68px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '16px',
                    background: '#FBEAF2',
                    color: '#C02678',
                    fontSize: '34px',
                    fontWeight: 600
                  }}
                >
                  {report.icon}
                </div>

                <div>
                  <div
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      letterSpacing: '1.3px',
                      color: '#C02678',
                      marginBottom: '8px'
                    }}
                  >
                    {report.tag}
                  </div>

                  <h3
                    style={{
                      margin: '0 0 8px',
                      fontSize: '22px',
                      fontWeight: 700,
                      color: '#172A3A'
                    }}
                  >
                    {report.title}
                  </h3>

                  <p
                    style={{
                      margin: 0,
                      fontSize: '15px',
                      color: '#687780'
                    }}
                  >
                    {report.description}
                  </p>
                </div>
              </div>

              {/* REPORT BUTTON */}
              {isLoggedIn && selectedCompanyId ? (
                <Link
                  to={`${report.path}?company_id=${encodeURIComponent(selectedCompanyId)}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '15px 28px',
                    borderRadius: '9px',
                    background: '#C02678',
                    color: '#FFFFFF',
                    fontSize: '14px',
                    fontWeight: 600,
                    textDecoration: 'none',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    transition: 'background 0.2s ease'
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.background =
                      '#991B5B'
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.background =
                      '#C02678'
                  }}
                >
                  View
                </Link>
              ) : isGuest ? (
                <Link
                  to="/login"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    padding: '14px 22px',
                    borderRadius: '9px',
                    background: '#F5EDF1',
                    border: '1px solid #E8D4DF',
                    color: '#8E2A4D',
                    fontSize: '14px',
                    fontWeight: 600,
                    textDecoration: 'none',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect
                      x="5"
                      y="10"
                      width="14"
                      height="11"
                      rx="2"
                    />
                    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                  </svg>

                  Login to View
                </Link>
              ) : (
                <button
                  type="button"
                  disabled
                  style={{
                    padding: '14px 22px',
                    borderRadius: '9px',
                    background: '#F3F4F6',
                    border: '1px solid #E5E7EB',
                    color: '#9CA3AF',
                    fontSize: '14px',
                    fontWeight: 600,
                    cursor: 'not-allowed',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  {authStatus === 'checking'
                    ? 'Checking...'
                    : 'View unavailable'}
                </button>
              )}
            </div>
          ))}
        </div>
      </Section>

      <Section tint title="How Credit OS helps">
        <Steps
          items={[
            {
              t: 'Organise',
              d: 'Bring financial information into one place.'
            },
            {
              t: 'Understand',
              d: 'See performance through clear reports.'
            },
            {
              t: 'Prepare',
              d: 'Get ready for financing discussions.'
            }
          ]}
        />
      </Section>

      <Cta
        title="Know your numbers before you borrow."
        text="Start with a clear picture of your financial position."
      >
        <Btn to={O}>
          Explore Lender Offers
        </Btn>

        <Btn to={L} v="s">
          Loan Products
        </Btn>
      </Cta>
    </>
  )
}