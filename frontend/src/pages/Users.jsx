import { useState } from 'react'
import { Plus, Search, Trash2 } from 'lucide-react'
import api, { errText } from '../api'
import { useAuth } from '../auth'
import { Avatar, Badge, Card, Field, Modal, PageHead, Spinner, Table, Tabs, toast, useFetch } from '../components/ui'
import { ROLE_MN, fdt } from '../util'
import { BodyProgress } from './Progress'
import { Schedule } from './Schedule'

const ROLES = ['member', 'trainer', 'student', 'teacher', 'reception', 'admin']

function UserForm({ initial, roles, onClose, onDone }) {
  const { user: me } = useAuth()
  const edit = !!initial?.id
  const [f, setF] = useState({ role: roles[0], first_name: '', last_name: '', email: '', phone: '', assigned_to: '', goal: '', is_active: true, ...initial })
  const [err, setErr] = useState('')
  const [temp, setTemp] = useState(null)
  const needsAssign = f.role === 'member' || f.role === 'student'
  const [staff] = useFetch(() => (needsAssign ? api.get(`/users/?role=${f.role === 'member' ? 'trainer' : 'teacher'}`).then((r) => r.data) : []), [f.role])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault(); setErr('')
    const body = { ...f, assigned_to: f.assigned_to || null }
    delete body.avatar
    try {
      if (edit) { await api.patch(`/users/${initial.id}/`, body); toast('Хадгалагдлаа'); onDone() }
      else { const { data } = await api.post('/users/', body); setTemp(data) }
    } catch (e2) { setErr(errText(e2)) }
  }
  if (temp) return (
    <Modal title="Хэрэглэгч бүртгэгдлээ" onClose={onDone}>
      <div className="okmsg">Автоматаар код өгөгдлөө</div>
      <div className="stack"><div>Код: <b>{temp.code}</b></div><div>Нэвтрэх нэр: <b>{temp.email}</b></div><div>Нэг удаагийн нууц үг: <b style={{ fontSize: 20 }}>{temp.temp_password}</b></div><div className="small mut">Мэдээллийг хэрэглэгчид өгнө үү (имэйлээр мөн илгээгдсэн). Нэвтэрсний дараа нууц үгээ солино.</div><button className="btn block" onClick={onDone}>Ойлголоо</button></div>
    </Modal>
  )
  return (
    <Modal title={edit ? 'Хэрэглэгч засах' : 'Хэрэглэгч бүртгэх'} onClose={onClose}>
      {err && <div className="err">{err}</div>}
      <form onSubmit={submit}>
        {!edit && roles.length > 1 && <Field label="Дүр"><select className="inp" value={f.role} onChange={set('role')}>{roles.map((r) => <option key={r} value={r}>{ROLE_MN[r]}</option>)}</select></Field>}
        <div className="fgrid">
          <Field label="Овог"><input className="inp" value={f.last_name} onChange={set('last_name')} required /></Field>
          <Field label="Нэр"><input className="inp" value={f.first_name} onChange={set('first_name')} required /></Field>
          <Field label="Имэйл"><input className="inp" type="email" value={f.email} onChange={set('email')} required disabled={edit} /></Field>
          <Field label="Утас"><input className="inp" value={f.phone} onChange={set('phone')} /></Field>
        </div>
        {needsAssign && <AssignmentPicker role={f.role} staff={staff || []} value={f.assigned_to} onChange={(v) => setF({ ...f, assigned_to: v })} />}
        {needsAssign && <Field label="Зорилго"><input className="inp" value={f.goal} onChange={set('goal')} /></Field>}
        {edit && me.role === 'admin' && <Field label="Төлөв"><select className="inp" value={f.is_active ? '1' : '0'} onChange={(e) => setF({ ...f, is_active: e.target.value === '1' })}><option value="1">Идэвхтэй</option><option value="0">Идэвхгүй</option></select></Field>}
        <button className="btn block">{edit ? 'Хадгалах' : 'Бүртгэх (код автоматаар олгоно)'}</button>
      </form>
    </Modal>
  )
}

function AssignmentPicker({ role, staff, value, onChange }) {
  const [loads, setLoads] = useState({})
  const [manual, setManual] = useState(Boolean(value))
  useFetch(async () => {
    const { data } = await api.get(`/users/?role=${role}`)
    const counts = {}
    data.forEach((u) => { if (u.assigned_to) counts[u.assigned_to] = (counts[u.assigned_to] || 0) + 1 })
    setLoads(counts)
    return data
  }, [role])
  const sorted = [...staff].sort((a, b) => (loads[a.id] || 0) - (loads[b.id] || 0) || new Date(a.date_joined) - new Date(b.date_joined))
  const label = role === 'member' ? 'Дасгажуулагч' : 'Багш'
  return <Field label={label}>
    <div className="row" style={{ marginBottom: 8 }}>
      <button type="button" className={'chip' + (!manual ? ' on' : '')} onClick={() => { setManual(false); onChange(sorted[0] ? String(sorted[0].id) : '') }}>Автоматаар оноох</button>
      <button type="button" className={'chip' + (manual ? ' on' : '')} onClick={() => setManual(true)}>Гараар сонгох</button>
    </div>
    <select className="inp" value={value ?? ''} disabled={!manual} required onChange={(e) => onChange(e.target.value)}>
      <option value="">— {label} сонгох —</option>
      {sorted.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.code}) · Ачаалал {loads[s.id] || 0}</option>)}
    </select>
  </Field>
}

function Detail({ u, onClose, onEdit }) {
  const { user: me } = useAuth()
  const [tab, setTab] = useState('info')
  const [att] = useFetch(() => (u.role === 'member' ? api.get(`/attendance/?member=${u.id}`).then((r) => r.data.slice(0, 10)) : []), [u.id])
  const [ms] = useFetch(() => api.get(`/memberships/?user=${u.id}`).then((r) => r.data), [u.id])
  const tabs = u.role === 'member' && (me.role === 'trainer' || me.role === 'admin') ? [['info', 'Мэдээлэл'], ['progress', 'Ахиц, хэмжилт'], ['workouts', 'Дасгал'], ['meals', 'Хоол']] : [['info', 'Мэдээлэл']]
  return (
    <Modal title={u.full_name} onClose={onClose} wide>
      <div className="stack">
        {tabs.length > 1 && <Tabs tabs={tabs} value={tab} onChange={setTab} />}
        {tab === 'info' && (
          <>
            <div className="row"><Avatar user={u} large /><div><h2>{u.full_name}</h2><div className="mut">{ROLE_MN[u.role]} · {u.code}</div><div className="small">{u.phone} · {u.email}</div>{u.assigned_name && <div className="small">Хариуцсан: <b>{u.assigned_name}</b></div>}{u.goal && <div className="small">Зорилго: {u.goal}</div>}</div></div>
            {(ms || []).slice(0, 3).map((m) => <div className="li" key={m.id}><div className="grow">{m.start_date} → {m.end_date}</div><Badge tone={m.days_left <= 1 ? 'red' : 'ok'}>{Math.max(m.days_left, 0)} хоног</Badge></div>)}
            {u.role === 'member' && <div><b>Ирц</b>{(att || []).map((a) => <div className="li" key={a.id}><div className="grow">{fdt(a.check_in)}</div><span className="mut">Локер {a.locker_number ?? '-'}</span></div>)}</div>}
            {onEdit && <button className="btn ghost" onClick={onEdit}>Засах</button>}
          </>
        )}
        {tab === 'progress' && <BodyProgress memberId={u.id} />}
        {tab === 'workouts' && <Schedule kind="workouts" memberId={u.id} embedded />}
        {tab === 'meals' && <Schedule kind="meals" memberId={u.id} embedded />}
      </div>
    </Modal>
  )
}

export function UsersPage({ fixedRole, title }) {
  const { user: me } = useAuth()
  const [role, setRole] = useState(fixedRole || '')
  const [q, setQ] = useState('')
  const [rows, loading, reload] = useFetch(() => api.get(`/users/?${role ? `role=${role}&` : ''}q=${encodeURIComponent(q)}`).then((r) => r.data), [role, q])
  const [form, setForm] = useState(null)
  const [view, setView] = useState(null)
  const canCreate = me.role === 'admin' || (me.role === 'reception' && (!fixedRole || fixedRole === 'member' || fixedRole === 'student'))
  const roles = me.role === 'admin' ? (fixedRole ? [fixedRole] : ROLES) : (fixedRole === 'student' ? ['student'] : ['member', 'student'])
  const del = async (u) => { if (confirm(`${u.full_name} устгах уу?`)) { try { await api.delete(`/users/${u.id}/`); reload() } catch (e) { toast(errText(e)) } } }
  const sub = { trainer: 'Нэр, кодоор хайж дэлгэрэнгүйг харна', teacher: 'Сурагчид', reception: 'Бүх гишүүд' }[me.role] || ''
  return (
    <div className="page">
      <PageHead title={title || 'Хэрэглэгчид'} sub={sub}>
        {canCreate && <button className="btn" onClick={() => setForm({})}><Plus size={16} /> Бүртгэх</button>}
      </PageHead>
      <div className="row" style={{ marginBottom: 14 }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 200 }}><Search size={16} style={{ position: 'absolute', left: 12, top: 13, color: 'var(--mut)' }} /><input className="inp" style={{ paddingLeft: 36 }} placeholder="Нэр, код, утасаар хайх" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {!fixedRole && me.role === 'admin' && <select className="inp" style={{ width: 170 }} value={role} onChange={(e) => setRole(e.target.value)}><option value="">Бүх дүр</option>{ROLES.map((r) => <option key={r} value={r}>{ROLE_MN[r]}</option>)}</select>}
      </div>
      <Card>
        {loading ? <Spinner /> : <Table rows={rows || []} onRow={setView} empty="Хэрэглэгч олдсонгүй" cols={[
          { h: '', r: (u) => <Avatar user={u} /> }, { h: 'Код', r: (u) => u.code }, { h: 'Нэр', r: (u) => <b>{u.full_name}</b> }, { h: 'Дүр', r: (u) => <Badge>{ROLE_MN[u.role]}</Badge> },
          { h: 'Утас', r: (u) => u.phone }, { h: 'Хариуцсан', r: (u) => u.assigned_name || '-' }, { h: 'Төлөв', r: (u) => <Badge tone={u.is_active ? 'ok' : 'gray'}>{u.is_active ? 'Идэвхтэй' : 'Идэвхгүй'}</Badge> },
          ...(me.role === 'admin' ? [{ h: '', r: (u) => <button className="iconbtn" onClick={(e) => { e.stopPropagation(); del(u) }}><Trash2 size={15} /></button> }] : []),
        ]} />}
      </Card>
      {view && <Detail u={view} onClose={() => setView(null)} onEdit={me.role !== 'trainer' ? () => { setForm(view); setView(null) } : null} />}
      {form && <UserForm initial={form.id ? form : null} roles={roles} onClose={() => setForm(null)} onDone={() => { setForm(null); reload() }} />}
    </div>
  )
}
