import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useUI } from '../components'

export default function RegisterBusiness() {
  const ui = useUI()
  const [form, setForm] = useState({ company: '', name: '', email: '', phone: '', password: '' })

  const change = (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [e.target.name]: e.target.value })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    // Backend later: send `form` to your register API here.
    ui.toast('Registration is not connected yet.')
  }

  return (
    <div className="auth">
      <div className="auth-main">
        <form className="auth-form" onSubmit={submit}>
          <h2>Register your business</h2>
          <p className="auth-sub">Create your Credit OS account.</p>

          <label htmlFor="company">Business name</label>
          <input id="company" name="company" required value={form.company} onChange={change} />

          <label htmlFor="name">Your name</label>
          <input id="name" name="name" required value={form.name} onChange={change} />

          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required value={form.email} onChange={change} />

          <label htmlFor="phone">Mobile number</label>
          <input id="phone" name="phone" type="tel" required value={form.phone} onChange={change} />

          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" required minLength={8} value={form.password} onChange={change} />

          <button className="btn p" type="submit">Create account</button>
          <p className="auth-alt">
            Already have an account? <Link className="lk" to="/login">Log in</Link>
          </p>
        </form>
      </div>
    </div>
  )
}