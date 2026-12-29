
import { useState, type FormEvent, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import { useUI } from '../components'

type AccountType = 'admin' | 'business'

export default function RegisterBusiness() {
  const ui = useUI()

  const [accountType, setAccountType] = useState<AccountType>('business')

  const [form, setForm] = useState({
    organizationName: '',
    name: '',
    designation: '',
    email: '',
    phone: '',
    gstin: '',
    address: '',
    password: '',
    confirmPassword: ''
  })

  const change = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()

    if (form.password !== form.confirmPassword) {
      ui.toast('Passwords do not match.')
      return
    }

    // Registration API will be connected in the next phase.
    ui.toast('Registration is not connected yet.')
  }

  return (
    <div className="auth">
      <div className="auth-main">
        <form className="auth-form" onSubmit={submit}>
          <h2>Create your CreditOS account</h2>
          <p className="auth-sub">
            Register to get started with CreditOS.
          </p>

          <div className="register-switch">
            <button
              type="button"
              className={accountType === 'admin' ? 'active' : ''}
              onClick={() => setAccountType('admin')}
            >
              Admin
            </button>

            <button
              type="button"
              className={accountType === 'business' ? 'active' : ''}
              onClick={() => setAccountType('business')}
            >
              Business / CA / User
            </button>
          </div>

          {accountType === 'business' && (
            <>
              <label htmlFor="organizationName">
                Business Name / CA Firm Name / User Name
              </label>
              <input
                id="organizationName"
                name="organizationName"
                required
                value={form.organizationName}
                onChange={change}
              />

              <label htmlFor="designation">Designation</label>
              <input
                id="designation"
                name="designation"
                placeholder="e.g. Owner, CA, Director, Accountant"
                required
                value={form.designation}
                onChange={change}
              />
            </>
          )}

          <label htmlFor="name">Full Name</label>
          <input
            id="name"
            name="name"
            required
            value={form.name}
            onChange={change}
          />

          <label htmlFor="email">Email Address</label>
          <input
            id="email"
            name="email"
            type="email"
            required
            value={form.email}
            onChange={change}
          />

          <label htmlFor="phone">Contact Number</label>
          <input
            id="phone"
            name="phone"
            type="tel"
            required
            value={form.phone}
            onChange={change}
          />

          {accountType === 'business' && (
            <>
              <label htmlFor="gstin">GSTIN (Optional)</label>
              <input
                id="gstin"
                name="gstin"
                value={form.gstin}
                onChange={change}
              />

              <label htmlFor="address">Business / Registered Address</label>
              <textarea
                id="address"
                name="address"
                required
                value={form.address}
                onChange={change}
              />
            </>
          )}

          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            minLength={8}
            required
            value={form.password}
            onChange={change}
          />

          <label htmlFor="confirmPassword">Confirm Password</label>
          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            minLength={8}
            required
            value={form.confirmPassword}
            onChange={change}
          />

          <button className="btn p" type="submit">
            Create account
          </button>

          <p className="auth-alt">
            Already have an account?{' '}
            <Link className="lk" to="/login">Log in</Link>
          </p>
        </form>
      </div>
    </div>
  )
}
