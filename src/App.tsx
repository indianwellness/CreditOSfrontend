
import { Routes, Route } from 'react-router-dom'
import { Layout } from './components'

import Home from './pages/Home'
import Services from './pages/Services'
import Health from './pages/Health'
import Loans from './pages/Loans'
import Offers from './pages/Offers'
import Partner from './pages/Partner'
import Privacy from './pages/Privacy'
import RegisterBusiness from './pages/RegisterBussiness'
import RegisterLender from './pages/RegisterLender'
import Login from './pages/Login'

import BalanceSheet from './pages/BalanceSheet'
import ProfitLoss from './pages/ProfitLoss'
import CashFlow from './pages/CashFlow'

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/financial-data-services" element={<Services />} />
        <Route path="/msme-financial-health" element={<Health />} />

        {/* Financial Reports */}
        <Route path="/financial-reports/balance-sheet" element={<BalanceSheet />} />
<Route path="/financial-reports/profit-loss" element={<ProfitLoss />} />
       <Route path="/financial-reports/cash-flow" element={<CashFlow />} />

        <Route path="/loan-products" element={<Loans />} />
        <Route path="/lender-offers" element={<Offers />} />
        <Route path="/partner-with-us" element={<Partner />} />
        <Route path="/privacy-and-help" element={<Privacy />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register/business" element={<RegisterBusiness />} />
        <Route path="/register/lender" element={<RegisterLender />} />

        <Route path="*" element={<Home />} />
      </Routes>
    </Layout>
  )
}
