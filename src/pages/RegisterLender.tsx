import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useUI } from '../components'

export default function RegisterLender() {
  const ui = useUI()
  const [form, setForm] = useState({ institution: '', type: 'Bank', contact: '', email: '', phone: '', password: '' })

  const change = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [e.target.name]: e.target.value })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    // Backend later: send `form` to your lender register API here.
    ui.toast('Registration is not connected yet.')
  }

  return (
    <div className="auth">
      <div className="auth-main">
        <form className="auth-form" onSubmit={submit}>
          <h2>Register your institution</h2>
          <p className="auth-sub">Create a Credit OS account for your bank or NBFC.</p>

          <label htmlFor="institution">Institution name</label>
          <input id="institution" name="institution" required value={form.institution} onChange={change} />

          <label htmlFor="type">Institution type</label>
          <select id="type" name="type" value={form.type} onChange={change}>
            <option>Bank</option>
            <option>NBFC</option>
            <option>Other</option>
          </select>

          <label htmlFor="contact">Contact person</label>
          <input id="contact" name="contact" required value={form.contact} onChange={change} />

          <label htmlFor="email">Work email</label>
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