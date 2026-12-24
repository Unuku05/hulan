import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapPin, Phone } from 'lucide-react'
import api, { errText } from '../api'
import { useAuth } from '../auth'
import { Facebook, Field, Instagram, Tabs } from '../components/ui'

export default function Login() {
  const { login, brand } = useAuth()
  const nav = useNavigate()
  const [mode, setMode] = useState('login') // login | register | verify
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const [busy, setBusy] = useState(false)
  const [f, setF] = useState({ role: 'member', last_name: '', first_name: '', email: '', phone: '', password: '', login: '', code: '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const run = async (fn) => {
    setErr(''); setOk(''); setBusy(true)
    try { await fn() } catch (e) {
      const d = e?.response?.data
      if (d?.code === 'email_not_verified' || d?.detail === 'Имэйл баталгаажаагүй байна') {
        setMode('verify'); setErr('Имэйл баталгаажаагүй байна. Имэйл рүү ирсэн кодоо оруулна уу.')
      } else setErr(errText(e))
    } finally { setBusy(false) }
  }

  const doLogin = (e) => { e.preventDefault(); run(async () => { await login(f.login, f.password); nav('/') }) }
  const doRegister = (e) => {
    e.preventDefault()
    run(async () => {
      try {
        await api.post('/auth/register/', { role: f.role, last_name: f.last_name, first_name: f.first_name, email: f.email, phone: f.phone, password: f.password })
        setMode('verify'); setOk('Баталгаажуулах код ' + f.email + ' хаяг руу илгээгдлээ')
      } catch (e) {
        if (e?.response?.status !== 503) throw e
        setMode('verify'); setErr(e.response.data?.detail || 'Код илгээгдсэнгүй. Дахин илгээнэ үү.')
      }
    })
  }
  const doVerify = (e) => {
    e.preventDefault()
    run(async () => {
      const email = f.email || f.login
      const { data } = await api.post('/auth/verify/', { email, code: f.code })
      setMode('login'); setF({ ...f, login: email, code: '' }); setOk(`Баталгаажлаа. Таны код: ${data.code}. Одоо нэвтэрнэ үү.`)
    })
  }
  const resend = () => run(async () => { await api.post('/auth/resend/', { email: f.email || f.login }); setOk('Код дахин илгээгдлээ') })

  return (
    <div className="login">
      <div className="login-art">
        <div><img src="/logo.svg" alt="" /><h1>{brand.gym_name}</h1><p style={{ fontSize: 18, opacity: .9 }}>{brand.slogan}</p></div>
        <div className="stack" style={{ opacity: .9, fontSize: 14 }}>
          <div className="row"><Phone size={16} /> {brand.phone}</div>
          <div className="row"><MapPin size={16} /> {brand.address}</div>
          <div className="row">
            {brand.facebook && <a href={brand.facebook} style={{ color: '#fff' }}><Facebook size={18} /></a>}
            {brand.instagram && <a href={brand.instagram} style={{ color: '#fff' }}><Instagram size={18} /></a>}
          </div>
        </div>
      </div>
      <div className="login-form">
        <div className="login-box">
          <div className="row" style={{ marginBottom: 18 }}><img src="/logo.svg" alt="" style={{ width: 44, height: 44, borderRadius: 12 }} /><div><b>{brand.gym_name}</b><div className="small mut">{brand.slogan}</div></div></div>
          {mode !== 'verify' && <Tabs tabs={[['login', 'Нэвтрэх'], ['register', 'Бүртгүүлэх']]} value={mode} onChange={(m) => { setMode(m); setErr(''); setOk('') }} />}
          <div style={{ height: 16 }} />
          {err && <div className="err">{err}</div>}
          {ok && <div className="okmsg">{ok}</div>}

          {mode === 'login' && (
            <form onSubmit={doLogin}>
              <Field label="Имэйл, код эсвэл нэвтрэх нэр"><input className="inp" value={f.login} onChange={set('login')} autoComplete="username" required /></Field>
              <Field label="Нууц үг"><input className="inp" type="password" value={f.password} onChange={set('password')} autoComplete="current-password" required /></Field>
              <button className="btn block" disabled={busy}>{busy ? 'Түр хүлээнэ үү…' : 'Нэвтрэх'}</button>
              <p className="small mut">Багш, дасгажуулагч, ресепшионы нэвтрэх нэр, нэг удаагийн нууц үгийг админ өгнө.</p>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={doRegister}>
              <Field label="Та хэн бэ?">
                <div className="row">
                  <button type="button" className={'chip' + (f.role === 'member' ? ' on' : '')} onClick={() => setF({ ...f, role: 'member' })}>Гишүүн (фитнесс)</button>
                  <button type="button" className={'chip' + (f.role === 'student' ? ' on' : '')} onClick={() => setF({ ...f, role: 'student' })}>Сурагч (сургалт)</button>
                </div>
              </Field>
              <div className="fgrid">
                <Field label="Овог"><input className="inp" value={f.last_name} onChange={set('last_name')} required /></Field>
                <Field label="Нэр"><input className="inp" value={f.first_name} onChange={set('first_name')} required /></Field>
              </div>
              <Field label="Имэйл хаяг"><input className="inp" type="email" value={f.email} onChange={set('email')} required /></Field>
              <Field label="Утасны дугаар"><input className="inp" type="tel" value={f.phone} onChange={set('phone')} required /></Field>
              <Field label="Нууц үг (6+ тэмдэгт)"><input className="inp" type="password" minLength={6} value={f.password} onChange={set('password')} required /></Field>
              <button className="btn block" disabled={busy}>{busy ? 'Түр хүлээнэ үү…' : 'Бүртгүүлэх'}</button>
            </form>
          )}

          {mode === 'verify' && (
            <form onSubmit={doVerify}>
              <h2 style={{ marginBottom: 10 }}>Имэйл баталгаажуулах</h2>
              <Field label="Имэйл"><input className="inp" type="email" value={f.email || f.login} onChange={set('email')} required /></Field>
              <Field label="6 оронтой код"><input className="inp" inputMode="numeric" maxLength={6} value={f.code} onChange={set('code')} required /></Field>
              <button className="btn block" disabled={busy}>Баталгаажуулах</button>
              <div className="row spread" style={{ marginTop: 12 }}>
                <button type="button" className="btn ghost sm" onClick={resend}>Код дахин илгээх</button>
                <button type="button" className="btn ghost sm" onClick={() => setMode('login')}>Буцах</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
