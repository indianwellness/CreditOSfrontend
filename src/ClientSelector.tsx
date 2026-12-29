
import { useEffect, useState } from 'react'

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'

type Company = {
  id: number | string
  company_name: string
}

type ClientSelectorProps = {
  value: string
  onChange: (id: string) => void
  modal?: boolean
}

export default function ClientSelector({
  value,
  onChange,
  modal = false,
}: ClientSelectorProps) {
  const [companies, setCompanies] = useState<Company[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function fetchCompanies() {
      try {
        setLoading(true)
        setError('')

        const response = await fetch(
          `${API_BASE_URL}/api/companies`,
          { credentials: 'include', 
            signal: controller.signal 
          }
        )

        const result = await response.json()

        if (!response.ok || !result.success) {
          throw new Error(result.message || 'Unable to load clients.')
        }

        setCompanies(result.companies || [])
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return
        setError(err instanceof Error ? err.message : 'Unable to load clients.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    fetchCompanies()
    return () => controller.abort()
  }, [])

  return (
    <div className={modal ? 'client-modal-overlay' : 'client-selector'}>
      <div className={modal ? 'client-modal' : 'client-selector-inner'}>
        {modal && (
          <>
            <h2>Select a Client</h2>
            <p>Please select a client to view their financial reports.</p>
          </>
        )}

        {!modal && <label htmlFor="client-select">Select Client</label>}

        {loading ? (
          <p>Loading clients...</p>
        ) : error ? (
          <p className="client-error">{error}</p>
        ) : (
          <select
            id="client-select"
            value={value}
            onChange={e => onChange(e.target.value)}
          >
            <option value="">Choose a client</option>
            {companies.map(company => (
              <option key={company.id} value={String(company.id)}>
                {company.company_name}
              </option>
            ))}
          </select>
        )}

        {!loading && !error && companies.length === 0 && (
          <p>No clients available.</p>
        )}
      </div>
    </div>
  )
}
