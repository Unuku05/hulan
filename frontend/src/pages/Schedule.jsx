import { useState } from 'react'
import { Copy, Plus, Trash2 } from 'lucide-react'
import api, { errText } from '../api'
import { useAuth } from '../auth'
import Calendar from '../components/Calendar'
import { Badge, Card, Check, Empty, Field, Modal, PageHead, Spinner, toast, useFetch } from '../components/ui'
import { MEAL_MN, addDays, mondayOf, today } from '../util'

// kind: 'workouts' | 'meals'. memberId бол дасгажуулагч тухайн гишүүнийг удирдаж байна.
export function Schedule({ kind, memberId, onlyToday = false, embedded = false }) {
  const { user } = useAuth()
  const isMeal = kind === 'meals'
  const [sel, setSel] = useState(today())
  const [adding, setAdding] = useState(false)
  const [data, loading, reload] = useFetch(() => api.get(`/${kind}/${memberId ? `?member=${memberId}` : ''}`).then((r) => r.data), [kind, memberId])
  const own = user.role === 'member' && !memberId
  const day = onlyToday ? today() : sel
  const list = (data || []).filter((x) => x.date === day)
  const events = (data || []).map((x) => ({ date: x.date, label: isMeal ? `${MEAL_MN[x.meal_type]}: ${x.description}` : x.title, done: x.done, tone: isMeal ? 'meal' : '' }))

  const toggle = async (x) => { try { await api.patch(`/${kind}/${x.id}/`, { done: !x.done }); reload() } catch (e) { toast(errText(e)) } }
  const del = async (x) => { if (confirm('Устгах уу?')) { await api.delete(`/${kind}/${x.id}/`); reload() } }
  const copyWeek = async () => {
    const mon = mondayOf(day)
    const week = (data || []).filter((x) => x.date >= mon && x.date <= addDays(mon, 6))
    if (!week.length) return toast('Энэ 7 хоногт хуулах зүйл алга')
    const n = Math.min(12, Math.max(1, parseInt(prompt('Хэдэн 7 хоногт давтах вэ? (хөтөлбөрийн хугацаа, 1-12)', '4'), 10) || 0))
    if (!n) return
    for (let w = 1; w <= n; w++) {
      for (const x of week) {
        const body = isMeal ? { meal_type: x.meal_type, description: x.description, calories: x.calories } : { title: x.title, details: x.details }
        await api.post(`/${kind}/`, { ...body, date: addDays(x.date, 7 * w), ...(memberId ? { member: memberId } : {}) })
      }
    }
    toast(`${n} 7 хоногт хуулагдлаа`); reload()
  }
  const canEdit = (x) => !own || !x.by_trainer

  const body = (
    <Card title={onlyToday ? 'Өнөөдөр' : `${day} · ${isMeal ? 'Хоол' : 'Дасгал'}`} action={<div className="row">{!onlyToday && <button className="btn ghost sm" onClick={copyWeek}><Copy size={14} /> 7 хоногийг давтах</button>}<button className="btn sm" onClick={() => setAdding(true)}><Plus size={14} /> Нэмэх</button></div>}>
      {loading ? <Spinner /> : list.length === 0 ? <Empty>{onlyToday ? 'Өнөөдөр оноогоогүй байна. Өөрөө нэмж болно.' : 'Энэ өдөр юу ч алга'}</Empty> : list.map((x) => (
        <div className="li" key={x.id}>
          {(own || memberId) && <Check on={x.done} onClick={() => toggle(x)} />}
          <div className="grow">
            <b>{isMeal ? `${MEAL_MN[x.meal_type]} · ${x.description}` : x.title}</b>
            {!isMeal && x.details && <span className="small mut">{x.details}</span>}
            <span className="small">{x.by_trainer ? <Badge>Дасгажуулагч</Badge> : <Badge tone="gray">Өөрөө</Badge>} {isMeal && x.calories > 0 && <Badge tone="warn">{x.calories} ккал</Badge>}</span>
          </div>
          {canEdit(x) && <button className="iconbtn" onClick={() => del(x)} aria-label="Устгах"><Trash2 size={16} /></button>}
        </div>
      ))}
    </Card>
  )

  return (
    <div className={embedded ? '' : 'stack'}>
      {onlyToday ? body : (
        <div className="grid g2" style={{ alignItems: 'start', gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr)' }}>
          <Card title="Календар"><Calendar events={events} selected={sel} onSelect={setSel} defaultView="week" /></Card>
          <div>{body}</div>
        </div>
      )}
      {adding && <AddModal kind={kind} date={day} memberId={memberId} onClose={() => setAdding(false)} onDone={() => { setAdding(false); reload() }} />}
    </div>
  )
}

function AddModal({ kind, date, memberId, onClose, onDone }) {
  const isMeal = kind === 'meals'
  const [f, setF] = useState({ date: date < today() ? today() : date, title: '', sets: '', reps: '', meal_type: 'lunch', description: '', calories: '' })
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault()
    try {
      const body = isMeal ? { date: f.date, meal_type: f.meal_type, description: f.description, calories: Number(f.calories) || 0 } : { date: f.date, title: f.title, details: `${f.sets} сет × ${f.reps} давталт` }
      await api.post(`/${kind}/`, { ...body, ...(memberId ? { member: memberId } : {}) })
      onDone()
    } catch (e2) { setErr(errText(e2)) }
  }
  return (
    <Modal title={isMeal ? 'Хоол нэмэх' : 'Дасгал нэмэх'} onClose={onClose}>
      {err && <div className="err">{err}</div>}
      <form onSubmit={submit}>
        <Field label="Огноо"><input className="inp" type="date" min={today()} value={f.date} onChange={set('date')} required /></Field>
        {isMeal ? (
          <>
            <Field label="Хоолны цаг"><select className="inp" value={f.meal_type} onChange={set('meal_type')}>{Object.entries(MEAL_MN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="Хоол"><input className="inp" value={f.description} onChange={set('description')} required /></Field>
            <Field label="Калори (ккал)"><input className="inp" type="number" min="0" value={f.calories} onChange={set('calories')} /></Field>
          </>
        ) : (
          <>
            <Field label="Дасгалын нэр"><input className="inp" value={f.title} onChange={set('title')} placeholder="Жишээ: Хөлний өдөр" required /></Field>
            <div className="fgrid">
              <Field label="Сетийн тоо"><input className="inp" type="number" min="1" step="1" value={f.sets} onChange={set('sets')} required /></Field>
              <Field label="Нэг сетийн давталт"><input className="inp" type="number" min="1" step="1" value={f.reps} onChange={set('reps')} required /></Field>
            </div>
          </>
        )}
        <button className="btn block">Хадгалах</button>
      </form>
    </Modal>
  )
}

export function MyWorkoutsToday() {
  return <div className="page"><PageHead title="Өнөөдрийн дасгал" sub="Дасгажуулагчийн оноосон дасгал, мөн өөрөө нэмсэн дасгал" /><Schedule kind="workouts" onlyToday /></div>
}
export function MyWorkouts() {
  return <div className="page"><PageHead title="Дасгалын хуваарь" sub="7 хоног болон сараар харна, өөрөө дасгал зохионо" /><Schedule kind="workouts" /></div>
}
export function MyMeals() {
  return <div className="page"><PageHead title="Хоолны хуваарь" sub="Дасгажуулагчийн төлөвлөгөө болон өөрийн нэмсэн хоол" /><Schedule kind="meals" /></div>
}
