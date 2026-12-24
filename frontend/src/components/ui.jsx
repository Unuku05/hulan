import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { initials } from '../util'
import { mediaUrl } from '../api'

export const Spinner = () => <div className="spin" />
export const Empty = ({ children = 'Мэдээлэл алга' }) => <div className="empty">{children}</div>
export const Badge = ({ tone = '', children }) => <span className={'badge ' + tone}>{children}</span>

export function PageHead({ title, sub, children }) {
  return (
    <div className="page-h">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      <div className="row">{children}</div>
    </div>
  )
}

export function Card({ title, action, children, className = '' }) {
  return (
    <div className={'card ' + className}>
      {(title || action) && <div className="card-h"><h2>{title}</h2>{action}</div>}
      {children}
    </div>
  )
}

export function Stat({ icon: Icon, value, label, tone = '' }) {
  return (
    <div className={'card stat ' + tone}>
      <div className="ico"><Icon size={22} /></div>
      <div><b>{value ?? '-'}</b><span>{label}</span></div>
    </div>
  )
}

export function Field({ label, children }) {
  return <div className="field"><label>{label}</label>{children}</div>
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')}>
        <div className="modal-h"><h2>{title}</h2><button className="iconbtn" onClick={onClose}><X size={18} /></button></div>
        {children}
      </div>
    </div>
  )
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs">
      {tabs.map(([k, l]) => <button key={k} className={'tab' + (value === k ? ' on' : '')} onClick={() => onChange(k)}>{l}</button>)}
    </div>
  )
}

export function Avatar({ user, large }) {
  return <div className={'avatar' + (large ? ' lg' : '')}>{user?.avatar ? <img src={mediaUrl(user.avatar)} alt="" /> : initials(user)}</div>
}

export function Check({ on, onClick }) {
  return <button className={'check' + (on ? ' on' : '')} onClick={onClick} aria-label="хийсэн">{on && '✓'}</button>
}

export function Progress({ value, max }) {
  const p = max ? Math.min(100, Math.round((value / max) * 100)) : 0
  return <div className="bar"><i style={{ width: p + '%' }} /></div>
}

export function Table({ cols, rows, onRow, rowClass, empty }) {
  if (!rows?.length) return <Empty>{empty}</Empty>
  return (
    <div className="tw">
      <table className="t">
        <thead><tr>{cols.map((c, j) => <th key={j}>{c.h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id ?? i} className={(onRow ? 'click ' : '') + (rowClass?.(r) || '')} onClick={() => onRow?.(r)}>
              {cols.map((c, j) => <td key={j}>{c.r(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

let toastSet = null
export const toast = (m) => toastSet?.(m)
export function Toaster() {
  const [m, setM] = useState(null)
  useEffect(() => { toastSet = (x) => { setM(x); setTimeout(() => setM(null), 2600) }; return () => { toastSet = null } }, [])
  return m ? <div className="toast">{m}</div> : null
}

// Жижиг hook: GET + дахин ачаалах
export function useFetch(fn, deps = []) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let live = true
    setLoading(true)
    Promise.resolve(fn()).then((r) => live && setData(r)).catch(() => live && setData(null)).finally(() => live && setLoading(false))
    return () => { live = false }
    // eslint-disable-next-line
  }, [...deps, tick])
  return [data, loading, () => setTick((t) => t + 1)]
}

export const Facebook = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-label="Facebook"><path d="M13.5 22v-8h2.7l.5-3.2h-3.2V8.7c0-.9.4-1.7 1.8-1.7h1.5V4.2S15.5 4 14.3 4C11.8 4 10.2 5.5 10.2 8.2v2.6H7.5V14h2.7v8h3.3z" /></svg>
)
export const Instagram = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-label="Instagram"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg>
)
