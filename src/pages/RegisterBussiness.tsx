import { useState, type FormEvent, type ChangeEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useUI } from '../components'

type AccountType = 'admin' | 'business'
const EyeIcon = ({ off }: { off: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="M3 3l18 18" />}
  </svg>
)

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'

export default function RegisterBusiness() {
  const ui = useUI()
  const navigate = useNavigate()

  const [accountType, setAccountType] =
    useState<AccountType>('business')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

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
  const passwordChecks = [
    { label: 'At least 8 characters', valid: form.password.length >= 8 },
    { label: 'One uppercase letter (A-Z)', valid: /[A-Z]/.test(form.password) },
    { label: 'One lowercase letter (a-z)', valid: /[a-z]/.test(form.password) },
    { label: 'One number (0-9)', valid: /[0-9]/.test(form.password) },
    { label: 'One special character (!@#$%^&*)', valid: /[^A-Za-z0-9]/.test(form.password) }
  ]
  const isPasswordValid = passwordChecks.every(check => check.valid)

  const change = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setForm(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!isPasswordValid) {
    setError('Please meet all password requirements.')
    return
} 
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    // Admin accounts cannot be created through public registration.
    if (accountType === 'admin') {
      setError('Admin accounts must be created by an authorized administrator.')
      return
    }

    setLoading(true)

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/auth/register`,
        {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            name: form.name.trim(),
            email: form.email.trim(),
            password: form.password,
            organisation_name: form.organizationName.trim(),
            designation: form.designation.trim(),
            phone: form.phone.trim(),
            gstin: form.gstin.trim() || null,
            address: form.address.trim()
          })
        }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        setError(data.message || 'Registration failed.')
        return
      }

      ui.toast('Registration successful! Please log in.')
      navigate('/login', { replace: true })

    } catch {
      setError('Unable to connect to the server. Please try again.')
    } finally {
      setLoading(false)
    }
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
              onClick={() => {
                setAccountType('admin')
                setError('')
              }}
            >
              Admin
            </button>

            <button
              type="button"
              className={accountType === 'business' ? 'active' : ''}
              onClick={() => {
                setAccountType('business')
                setError('')
              }}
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

              <label htmlFor="designation">
                Designation
              </label>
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
              <label htmlFor="gstin">
                GSTIN (Optional)
              </label>
              <input
                id="gstin"
                name="gstin"
                value={form.gstin}
                onChange={change}
              />

              <label htmlFor="address">
                Business / Registered Address
              </label>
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
<div className="password-wrapper">
  <input id="password" name="password" required
    type={showPassword ? 'text' : 'password'}
    value={form.password} onChange={change} />
  <button type="button" className="eye-btn"
    aria-label={showPassword ? 'Hide password' : 'Show password'}
    onClick={() => setShowPassword(prev => !prev)}>
    <EyeIcon off={showPassword} />
  </button>
</div>

{form.password && (
  <div className="password-checks">
    {passwordChecks.map(check => (
      <p key={check.label} style={{ color: check.valid ? 'green' : '#888' }}>
        {check.valid ? '✓' : '○'} {check.label}
      </p>
    ))}
  </div>
)}

<label htmlFor="confirmPassword">Confirm Password</label>
<div className="password-wrapper">
  <input id="confirmPassword" name="confirmPassword" required
    type={showConfirmPassword ? 'text' : 'password'}
    value={form.confirmPassword} onChange={change} />
  <button type="button" className="eye-btn"
    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
    onClick={() => setShowConfirmPassword(prev => !prev)}>
    <EyeIcon off={showConfirmPassword} />
  </button>
</div>
     
      {error && (
        <p style={{ color: '#c0392b', marginTop: 12 }}>
          {error}
        </p>
      )}

      <button
        className="btn p"
        type="submit"
        disabled={loading || !isPasswordValid}
      >
        {loading ? 'Creating account...' : 'Create account'}
      </button>

      <p className="auth-alt">
        Already have an account?{' '}
        <Link className="lk" to="/login">
          Log in
        </Link>
      </p>
    </form>
      </div>
    </div>
  )
}