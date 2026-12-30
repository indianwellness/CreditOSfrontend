import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useUI } from '../components'

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'

const EyeIcon = ({ off }: { off: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="M3 3l18 18" />}
  </svg>
) 

export default function Login() {
  const ui = useUI()
  const navigate = useNavigate()
  
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/auth/login`,
        {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            email: email.trim(),
            password
          })
        }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        setError(data.message || 'Login failed.')
        return
      }

      ui.toast('Login successful!')
      navigate('/', { replace: true })

    } catch {
      setError('Unable to connect to the server. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="sec">
      <div className="wrap" style={{ maxWidth: 480 }}>
        <h2>Log in</h2>
        <p className="sub">Sign in to your Credit OS account.</p>

        <form className="card" onSubmit={submit}>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
          />

          <label htmlFor="password" style={{ marginTop: 16 }}>
            Password
          </label>
          <div className="password-wrapper">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="eye-btn"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword(prev => !prev)}
            >
              <EyeIcon off={showPassword} />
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
            disabled={loading}
            style={{ width: '100%', marginTop: 20 }}
          >
            {loading ? 'Logging in...' : 'Log in'}
          </button>

          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <Link className="lk" to="/forgot-password">
              Forgot password?
            </Link>

            <Link className="lk" to="/register/business">
              Create an account
            </Link>
          </div>
        </form>
      </div>
    </section>
  )
}