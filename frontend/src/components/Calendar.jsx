import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { DOW, MONTHS, addDays, iso, mondayOf, today } from '../util'
import { Tabs } from './ui'

// events: [{date:'YYYY-MM-DD', label, tone?:'', done?:bool}]
export default function Calendar({ events = [], selected, onSelect, defaultView = 'month' }) {
  const [view, setView] = useState(defaultView)
  const [anchor, setAnchor] = useState(today())
  const byDate = useMemo(() => {
    const m = {}
    events.forEach((e) => (m[e.date] ||= []).push(e))
    return m
  }, [events])

  const d = new Date(anchor + 'T00:00:00')
  let days = []
  if (view === 'week') {
    const s = mondayOf(anchor)
    days = Array.from({ length: 7 }, (_, i) => addDays(s, i))
  } else {
    const first = iso(new Date(d.getFullYear(), d.getMonth(), 1))
    const s = mondayOf(first)
    days = Array.from({ length: 42 }, (_, i) => addDays(s, i))
    if (new Date(days[35] + 'T00:00:00').getMonth() !== d.getMonth()) days = days.slice(0, 35)
  }
  const step = (n) => {
    if (view === 'week') setAnchor(addDays(anchor, 7 * n))
    else setAnchor(iso(new Date(d.getFullYear(), d.getMonth() + n, 1)))
  }
  const title = view === 'week' ? `${days[0].slice(5)} – ${days[6].slice(5)}` : `${d.getFullYear()} · ${MONTHS[d.getMonth()]}`

  return (
    <div>
      <div className="row spread" style={{ marginBottom: 12 }}>
        <div className="row">
          <button className="iconbtn" onClick={() => step(-1)}><ChevronLeft size={18} /></button>
          <b style={{ minWidth: 130, textAlign: 'center' }}>{title}</b>
          <button className="iconbtn" onClick={() => step(1)}><ChevronRight size={18} /></button>
          <button className="btn ghost sm" onClick={() => setAnchor(today())}>Өнөөдөр</button>
        </div>
        <Tabs tabs={[['week', '7 хоног'], ['month', 'Сар']]} value={view} onChange={setView} />
      </div>
      <div className={'cal ' + view}>
        {DOW.map((x) => <div key={x} className="dow">{x}</div>)}
        {days.map((s) => {
          const ev = byDate[s] || []
          const out = view === 'month' && new Date(s + 'T00:00:00').getMonth() !== d.getMonth()
          return (
            <div key={s} className={'day' + (s === today() ? ' today' : '') + (s === selected ? ' sel' : '') + (out ? ' out' : '')} onClick={() => onSelect?.(s)}>
              <div className="n">{Number(s.slice(8))}</div>
              {ev.length > 0 && <span className="dot" />}
              {ev.slice(0, view === 'week' ? 8 : 2).map((e, i) => <div key={i} className={'ev ' + (e.tone || '') + (e.done ? ' done' : '')}>{e.label}</div>)}
              {view === 'month' && ev.length > 2 && <div className="small mut">+{ev.length - 2}</div>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
