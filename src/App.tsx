import { useEffect, useState } from 'react'
import {
  Routes,
  Route,
  Navigate,
  Outlet,
} from 'react-router-dom'
import { Layout } from './components'

import Home from './pages/Home'
import Services from './pages/Services'
import Health from './pages/Health'
import Privacy from './pages/Privacy'
import RegisterBusiness from './pages/RegisterBussiness'
import Login from './pages/Login'
import DocumentManagement from './pages/DocumentManagement'

import BalanceSheet from './pages/BalanceSheet'
import ProfitLoss from './pages/ProfitLoss'
import CashFlow from './pages/CashFlow'

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:5000'

function ProtectedRoute() {
  const [loading, setLoading] = useState(true)
  const [authenticated, setAuthenticated] = useState(false)

  useEffect(() => {
    let active = true

    const checkAuth = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/auth/me`,
          { credentials: 'include' }
        )

        const data = await response.json()

        if (active) {
          setAuthenticated(
            response.ok && data.success === true
          )
        }
      } catch {
        if (active) setAuthenticated(false)
      } finally {
        if (active) setLoading(false)
      }
    }

    void checkAuth()

    return () => {
      active = false
    }
  }, [])

  if (loading) {
    return <p>Checking authentication...</p>
  }

  if (!authenticated) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}

export default function App() {
  return (
    <Layout>
      <Routes>

        {/* Public Pages */}

        <Route path="/" element={<Home />} />

        <Route
          path="/financial-data-services"
          element={<Services />}
        />

        <Route
          path="/msme-financial-health"
          element={<Health />}
        />

        <Route
          path="/privacy-and-help"
          element={<Privacy />}
        />

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/register/business"
          element={<RegisterBusiness />}
        />
        

        {/* Protected Financial Reports */}

        <Route element={<ProtectedRoute />}>

          <Route
            path="/financial-reports/balance-sheet"
            element={<BalanceSheet />}
          />

          <Route
            path="/financial-reports/profit-loss"
            element={<ProfitLoss />}
          />

          <Route
            path="/financial-reports/cash-flow"
            element={<CashFlow />}
          />

          <Route
           path="/document-management"
           element={<DocumentManagement />}
          />

        </Route>

        {/* Fallback */}

        <Route
          path="*"
          element={<Home />}
        />

      </Routes>
    </Layout>
  )
}