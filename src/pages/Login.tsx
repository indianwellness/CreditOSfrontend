import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useUI } from '../components'

export default function Login() {
  const ui = useUI()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    // Backend later: send email and password to your login API here.
    ui.toast('Login is not connected yet.')
  }

  return (
    <section className="sec">
      <div className="wrap" style={{ maxWidth: 480 }}>
        <h2>Log in</h2>
        <p className="sub">Sign in to your Credit OS account.</p>
        <form className="card" onSubmit={submit}>
          <label htmlFor="email">Email</label>
          <input id="email" type="email" required value={email} onChange={e => setEmail(e.target.value)} />

          <label htmlFor="password" style={{ marginTop: 16 }}>Password</label>
          <input id="password" type="password" required value={password} onChange={e => setPassword(e.target.value)} />

          <button className="btn p" type="submit" style={{ width: '100%', marginTop: 20 }}>Log in</button>

          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <Link className="lk" to="/forgot-password">Forgot password?</Link>
            <Link className="lk" to="/register">Create an account</Link>
          </div>
        </form>
      </div>
    </section>
  )
}