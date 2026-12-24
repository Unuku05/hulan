import { useState } from 'react'
import { Award, ExternalLink, Plus, Printer, Trash2 } from 'lucide-react'
import api, { errText } from '../api'
import { useAuth } from '../auth'
import Calendar from '../components/Calendar'
import { Badge, Card, Check, Empty, Field, Modal, PageHead, Spinner, Table, toast, useFetch } from '../components/ui'
import { fdt, money, today } from '../util'

const KIND = { video: 'Видео', practice: 'Практик' }

function LessonForm({ students, date, onClose, onDone }) {
  const [f, setF] = useState({ student: students[0]?.id || '', title: '', kind: 'video', date: date < today() ? today() : date, time: '', video_url: '', description: '' })
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault()
    try { const b = { ...f }; if (!b.time) delete b.time; await api.post('/lessons/', b); onDone() } catch (e2) { setErr(errText(e2)) }
  }
  return (
    <Modal title="Хичээл оноох" onClose={onClose}>
      {err && <div className="err">{err}</div>}
      <form onSubmit={submit}>
        <Field label="Сурагч"><select className="inp" value={f.student} onChange={set('student')} required>{students.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.code})</option>)}</select></Field>
        <Field label="Хичээлийн нэр"><input className="inp" value={f.title} onChange={set('title')} required /></Field>
        <div className="fgrid">
          <Field label="Төрөл"><select className="inp" value={f.kind} onChange={set('kind')}><option value="video">Видео</option><option value="practice">Практик</option></select></Field>
          <Field label="Огноо"><input className="inp" type="date" min={today()} value={f.date} onChange={set('date')} required /></Field>
          <Field label="Цаг"><input className="inp" type="time" value={f.time} onChange={set('time')} /></Field>
          {f.kind === 'video' && <Field label="Видео холбоос"><input className="inp" type="url" value={f.video_url} onChange={set('video_url')} /></Field>}
        </div>
        <Field label="Тайлбар"><textarea className="inp" value={f.description} onChange={set('description')} /></Field>
        <button className="btn block">Оноох</button>
      </form>
    </Modal>
  )
}

function LessonList({ rows, reload, teacher }) {
  const toggle = async (l) => { try { await api.patch(`/lessons/${l.id}/`, { done: !l.done }); reload() } catch (e) { toast(errText(e)) } }
  const del = async (l) => { if (confirm('Устгах уу?')) { await api.delete(`/lessons/${l.id}/`); reload() } }
  if (!rows.length) return <Empty>Хичээл алга</Empty>
  return rows.map((l) => (
    <div className="li" key={l.id}>
      {!teacher && <Check on={l.done} onClick={() => toggle(l)} />}
      <div className="grow"><b>{l.title}</b><span className="small mut">{teacher ? `${l.student_name} · ` : ''}{l.date} {l.time?.slice(0, 5) || ''} · {KIND[l.kind]}</span>{l.description && <span className="small">{l.description}</span>}</div>
      {l.video_url && <a className="btn ghost sm" href={l.video_url} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Үзэх</a>}
      {teacher ? <><Badge tone={l.done ? 'ok' : 'gray'}>{l.done ? 'Дууссан' : 'Хүлээгдэж буй'}</Badge><button className="iconbtn" onClick={() => del(l)}><Trash2 size={15} /></button></> : null}
    </div>
  ))
}

export function LessonsToday() {
  const { user } = useAuth()
  const teacher = user.role === 'teacher'
  const [rows, loading, reload] = useFetch(() => api.get(`/lessons/?date=${today()}`).then((r) => r.data))
  return (
    <div className="page">
      <PageHead title="Өнөөдрийн хичээл" sub={teacher ? 'Өнөөдөр орох хичээлүүд' : 'Багшийн оруулсан хичээл'} />
      <Card>{loading ? <Spinner /> : <LessonList rows={rows || []} reload={reload} teacher={teacher} />}</Card>
    </div>
  )
}

export function LessonsSchedule() {
  const { user } = useAuth()
  const teacher = user.role === 'teacher'
  const [rows, , reload] = useFetch(() => api.get('/lessons/').then((r) => r.data))
  const [students] = useFetch(() => (teacher ? api.get('/users/?role=student').then((r) => r.data) : []))
  const [sel, setSel] = useState(today())
  const [add, setAdd] = useState(false)
  const events = (rows || []).map((l) => ({ date: l.date, label: l.title, done: l.done }))
  return (
    <div className="page">
      <PageHead title="Хичээлийн хуваарь" sub={teacher ? '7 хоног, сарын хуваарь оруулж сурагч дээр хичээл оноох' : 'Багшийн оруулсан 7 хоног, сарын хуваарь'}>
        {teacher && <button className="btn" onClick={() => setAdd(true)}><Plus size={16} /> Хичээл оноох</button>}
      </PageHead>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.6fr) minmax(0,1fr)', alignItems: 'start' }}>
        <Card><Calendar events={events} selected={sel} onSelect={setSel} /></Card>
        <Card title={sel}><LessonList rows={(rows || []).filter((l) => l.date === sel)} reload={reload} teacher={teacher} /></Card>
      </div>
      {add && <LessonForm students={students || []} date={sel} onClose={() => setAdd(false)} onDone={() => { setAdd(false); reload() }} />}
    </div>
  )
}

function ExamForm({ onClose, onDone }) {
  const [f, setF] = useState({ title: '', date: today(), max_score: 100, pass_score: 60, description: '' })
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => { e.preventDefault(); try { await api.post('/exams/', f); onDone() } catch (e2) { setErr(errText(e2)) } }
  return (
    <Modal title="Шалгалт оруулах" onClose={onClose}>
      {err && <div className="err">{err}</div>}
      <form onSubmit={submit}>
        <Field label="Нэр"><input className="inp" value={f.title} onChange={set('title')} required /></Field>
        <div className="fgrid"><Field label="Огноо"><input className="inp" type="date" min={today()} value={f.date} onChange={set('date')} required /></Field><Field label="Дээд оноо"><input className="inp" type="number" value={f.max_score} onChange={set('max_score')} /></Field><Field label="Тэнцэх оноо"><input className="inp" type="number" value={f.pass_score} onChange={set('pass_score')} /></Field></div>
        <Field label="Тайлбар"><textarea className="inp" value={f.description} onChange={set('description')} /></Field>
        <button className="btn block">Хадгалах</button>
      </form>
    </Modal>
  )
}

function ExamResults({ exam, onClose }) {
  const [students] = useFetch(() => api.get('/users/?role=student').then((r) => r.data))
  const [res, , reload] = useFetch(() => api.get(`/exam-results/?exam=${exam.id}`).then((r) => r.data))
  const [scores, setScores] = useState({})
  const by = Object.fromEntries((res || []).map((r) => [r.student, r]))
  const save = async (s) => {
    const score = Number(scores[s.id])
    if (Number.isNaN(score)) return
    try {
      if (by[s.id]) await api.patch(`/exam-results/${by[s.id].id}/`, { score })
      else await api.post('/exam-results/', { exam: exam.id, student: s.id, score })
      toast('Дүн хадгалагдлаа'); reload()
    } catch (e) { toast(errText(e)) }
  }
  return (
    <Modal title={`${exam.title} · дүн`} onClose={onClose} wide>
      <div className="small mut" style={{ marginBottom: 8 }}>Дээд {exam.max_score} · тэнцэх {exam.pass_score}</div>
      {(students || []).map((s) => (
        <div className="li" key={s.id}>
          <div className="grow"><b>{s.full_name}</b><span className="small mut">{s.code}</span></div>
          {by[s.id] && <Badge tone={by[s.id].passed ? 'ok' : 'red'}>{by[s.id].passed ? 'Тэнцсэн' : 'Унасан'}</Badge>}
          <input className="inp" style={{ width: 90 }} type="number" min="0" max={exam.max_score} defaultValue={by[s.id]?.score} onChange={(e) => setScores({ ...scores, [s.id]: e.target.value })} placeholder="Оноо" />
          <button className="btn sm" onClick={() => save(s)}>Хадгалах</button>
        </div>
      ))}
    </Modal>
  )
}

export function ExamsPage() {
  const { user } = useAuth()
  const teacher = user.role === 'teacher'
  const [rows, loading, reload] = useFetch(() => api.get('/exams/').then((r) => r.data))
  const [add, setAdd] = useState(false)
  const [sel, setSel] = useState(null)
  const del = async (e, x) => { e.stopPropagation(); if (confirm('Шалгалт устгах уу?')) { await api.delete(`/exams/${x.id}/`); reload() } }
  return (
    <div className="page">
      <PageHead title="Шалгалт" sub={teacher ? 'Шалгалтын хуваарь оруулж, дүн бүртгэнэ' : 'Багшийн оруулсан шалгалт, дүн'}>{teacher && <button className="btn" onClick={() => setAdd(true)}><Plus size={16} /> Шалгалт нэмэх</button>}</PageHead>
      <Card>{loading ? <Spinner /> : <Table rows={rows || []} onRow={teacher ? setSel : undefined} empty="Шалгалт алга" cols={[
        { h: 'Огноо', r: (r) => r.date }, { h: 'Шалгалт', r: (r) => <b>{r.title}</b> }, { h: 'Тэнцэх / дээд', r: (r) => `${r.pass_score} / ${r.max_score}` },
        teacher ? { h: '', r: (r) => <button className="iconbtn" onClick={(e) => del(e, r)}><Trash2 size={15} /></button> } : { h: 'Миний дүн', r: (r) => (r.my_result ? <Badge tone={r.my_result.passed ? 'ok' : 'red'}>{r.my_result.score} · {r.my_result.passed ? 'Тэнцсэн' : 'Унасан'}</Badge> : <Badge tone="gray">{r.date >= today() ? 'Удахгүй' : 'Дүн ороогүй'}</Badge>) },
      ]} />}</Card>
      {add && <ExamForm onClose={() => setAdd(false)} onDone={() => { setAdd(false); reload() }} />}
      {sel && <ExamResults exam={sel} onClose={() => setSel(null)} />}
    </div>
  )
}

function CertCard({ c }) {
  return (
    <div className="card" style={{ textAlign: 'center', border: '3px double var(--blue)', padding: 28 }} id={`cert-${c.id}`}>
      <Award size={40} color="#e11d48" />
      <div className="mut small" style={{ letterSpacing: 2 }}>СЕРТИФИКАТ</div>
      <h1 style={{ margin: '10px 0' }}>{c.student_name}</h1>
      <div>{c.exam_title ? `"${c.exam_title}" шалгалтад амжилттай тэнцсэн` : 'Сургалтыг амжилттай дүүргэсэн'}</div>
      {c.note && <div className="mut" style={{ marginTop: 6 }}>{c.note}</div>}
      <div className="small mut" style={{ marginTop: 14 }}>№ {c.number} · {c.issued_at}{c.issued_by_name ? ` · ${c.issued_by_name}` : ''}</div>
    </div>
  )
}

export function CertificatesPage() {
  const { user } = useAuth()
  const teacher = user.role === 'teacher'
  const [certs, loading, reload] = useFetch(() => api.get('/certificates/').then((r) => r.data))
  const [passed, , reloadP] = useFetch(() => (teacher ? api.get('/exam-results/?passed=1').then((r) => r.data) : []))
  const [sel, setSel] = useState(null)
  const [note, setNote] = useState('')
  const issue = async () => {
    try { await api.post('/certificates/', { student: sel.student, exam: sel.exam, note }); toast('Сертификат олгогдлоо'); setSel(null); setNote(''); reload(); reloadP() } catch (e) { toast(errText(e)) }
  }
  return (
    <div className="page">
      <PageHead title="Сертификат" sub={teacher ? 'Шалгалтад тэнцсэн сурагчдад сертификат олгоно' : 'Шалгалтад тэнцсэн бол сертификат харагдана'}>{!teacher && !!certs?.length && <button className="btn ghost" onClick={() => window.print()}><Printer size={16} /> Хэвлэх</button>}</PageHead>
      {teacher && (
        <Card title="Шалгалтад тэнцсэн сурагчид">
          <Table rows={passed || []} onRow={(r) => !r.has_certificate && setSel(r)} empty="Тэнцсэн сурагч алга" cols={[{ h: 'Сурагч', r: (r) => <b>{r.student_name}</b> }, { h: 'Шалгалт', r: (r) => r.exam_title }, { h: 'Оноо', r: (r) => r.score }, { h: 'Сертификат', r: (r) => (r.has_certificate ? <Badge tone="ok">Олгосон</Badge> : <button className="btn sm">Олгох</button>) }]} />
        </Card>
      )}
      <div style={{ height: 14 }} />
      {loading ? <Spinner /> : !certs?.length ? <Card><Empty>{teacher ? 'Олгосон сертификат алга' : 'Одоогоор сертификат байхгүй. Шалгалтад тэнцвэл энд харагдана.'}</Empty></Card> : <div className="grid g2">{certs.map((c) => <CertCard key={c.id} c={c} />)}</div>}
      {sel && (
        <Modal title="Сертификат олгох" onClose={() => setSel(null)}>
          <div className="stack"><div><b>{sel.student_name}</b><div className="mut">{sel.exam_title} · {sel.score} оноо</div></div><Field label="Тайлбар / мэдээлэл"><textarea className="inp" value={note} onChange={(e) => setNote(e.target.value)} /></Field><button className="btn block" onClick={issue}>Олгох</button></div>
        </Modal>
      )}
    </div>
  )
}

// Багшийн "Төлбөр": сурагчийн төлбөрийн төлөв
export function StudentsPay() {
  const [rows, loading] = useFetch(() => api.get('/payments/').then((r) => r.data))
  const ST = { pending: ['warn', 'Төлөгдөөгүй'], paid: ['ok', 'Төлөгдсөн'], rejected: ['red', 'Татгалзсан'] }
  return (
    <div className="page">
      <PageHead title="Сурагчдын төлбөр" sub="Төлбөр төлөгдөөгүй сурагчид ресепшин дээр төлбөрөө төлнө" />
      <Card>{loading ? <Spinner /> : <Table rows={rows || []} empty="Төлбөр алга" cols={[{ h: 'Огноо', r: (r) => fdt(r.created_at) }, { h: 'Сурагч', r: (r) => <b>{r.user_name}</b> }, { h: 'Багц', r: (r) => r.plan_label }, { h: 'Дүн', r: (r) => money(r.amount) }, { h: 'Төлөв', r: (r) => <Badge tone={ST[r.status][0]}>{ST[r.status][1]}</Badge> }]} />}</Card>
    </div>
  )
}
