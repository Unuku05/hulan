import { useState } from 'react'
import api from '../api'
import Calendar from '../components/Calendar'
import { Avatar, Card, Empty, PageHead, Spinner, Tabs, useFetch } from '../components/ui'
import { MEAL_MN } from '../util'
import { BodyProgress } from './Progress'
import { Schedule } from './Schedule'

export function PlannerPage() {
  const [members, loading] = useFetch(() => api.get('/users/?role=member').then((r) => r.data))
  const [mid, setMid] = useState(null)
  const [tab, setTab] = useState('workouts')
  const m = (members || []).find((x) => x.id === mid)
  return (
    <div className="page">
      <PageHead title="Төлөвлөгөө" sub="Гишүүнээ сонгоод биеийн хэмжилт, дасгал, хоолны төлөвлөгөөг 7 хоногоор тохируулна" />
      {loading ? <Spinner /> : (
        <div className="stack">
          <Card title="Гишүүн сонгох">
            {!members?.length ? <Empty>Танд гишүүн оноогдоогүй байна</Empty> : <div className="row">{members.map((x) => <button key={x.id} className={'chip' + (mid === x.id ? ' on' : '')} onClick={() => setMid(x.id)}>{x.full_name} · {x.code}</button>)}</div>}
          </Card>
          {m && (
            <>
              <div className="row spread"><div className="row"><Avatar user={m} /><div><b>{m.full_name}</b>{m.goal && <div className="small mut">Зорилго: {m.goal}</div>}</div></div><Tabs tabs={[['workouts', 'Дасгал'], ['meals', 'Хоол'], ['body', 'Биеийн хэмжилт']]} value={tab} onChange={setTab} /></div>
              {tab === 'body' ? <BodyProgress memberId={m.id} /> : <Schedule key={tab + m.id} kind={tab} memberId={m.id} />}
            </>
          )}
        </div>
      )}
    </div>
  )
}

export function TrainerCalendar() {
  const [members] = useFetch(() => api.get('/users/?role=member').then((r) => r.data))
  const [w] = useFetch(() => api.get('/workouts/').then((r) => r.data))
  const [ml] = useFetch(() => api.get('/meals/').then((r) => r.data))
  const [sel, setSel] = useState(null)
  const name = Object.fromEntries((members || []).map((m) => [m.id, m.first_name || m.code]))
  const events = [
    ...(w || []).map((x) => ({ date: x.date, label: `${name[x.member] || ''}: ${x.title}`, done: x.done })),
    ...(ml || []).map((x) => ({ date: x.date, label: `${name[x.member] || ''}: ${MEAL_MN[x.meal_type]}`, tone: 'meal', done: x.done })),
  ]
  const dayItems = sel ? events.filter((e) => e.date === sel) : []
  return (
    <div className="page">
      <PageHead title="Календар" sub="Хариуцсан бүх гишүүний дасгал, хоолны хуваарь" />
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.6fr) minmax(0,1fr)', alignItems: 'start' }}>
        <Card><Calendar events={events} selected={sel} onSelect={setSel} /></Card>
        <Card title={sel || 'Өдөр сонгоно уу'}>{dayItems.length === 0 ? <Empty>Хуваарь алга</Empty> : dayItems.map((e, i) => <div key={i} className="li"><div className="grow">{e.label}</div>{e.done && <span className="badge ok">Хийсэн</span>}</div>)}</Card>
      </div>
    </div>
  )
}
