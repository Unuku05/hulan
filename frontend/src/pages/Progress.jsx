import { useState } from 'react'
import { Plus } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import api, { errText, mediaUrl } from '../api'
import { useAuth } from '../auth'
import { Badge, Card, Empty, Field, Modal, PageHead, Progress, Spinner, Table, toast, useFetch } from '../components/ui'
import { today } from '../util'

const F = [['weight', 'Жин (кг)'], ['height', 'Өндөр (см)'], ['body_fat', 'Өөх (%)'], ['chest', 'Цээж (см)'], ['waist', 'Бэлхүүс (см)'], ['hips', 'Түнх (см)']]

function Delta({ a, b, unit = '', goodDown = true }) {
  if (a == null || b == null) return <span className="mut">-</span>
  const d = (b - a).toFixed(1)
  const good = goodDown ? d <= 0 : d >= 0
  return <Badge tone={Number(d) === 0 ? 'gray' : good ? 'ok' : 'red'}>{d > 0 ? '+' : ''}{d}{unit}</Badge>
}

export function BodyProgress({ memberId }) {
  const [adding, setAdding] = useState(false)
  const [data, loading, reload] = useFetch(() => api.get(`/measurements/${memberId ? `?member=${memberId}` : ''}`).then((r) => r.data), [memberId])
  if (loading) return <Spinner />
  const rows = data || []
  const first = rows[0], last = rows[rows.length - 1]
  const photos = rows.filter((r) => r.photo)
  const num = (v) => (v == null ? null : Number(v))
  return (
    <div className="stack">
      <Card title="Биеийн хэмжилт" action={<button className="btn sm" onClick={() => setAdding(true)}><Plus size={14} /> Сарын хэмжилт нэмэх</button>}>
        {rows.length === 0 ? <Empty>Хэмжилт бүртгээгүй байна</Empty> : (
          <>
            <div className="tw">
              <table className="t">
                <thead><tr><th>Үзүүлэлт</th><th>Анхны ({first.date})</th><th>Сүүлийн ({last.date})</th><th>Өөрчлөлт</th></tr></thead>
                <tbody>
                  {F.filter(([k]) => rows.some((r) => r[k] != null)).map(([k, l]) => (
                    <tr key={k}><td><b>{l}</b></td><td>{first[k] ?? '-'}</td><td>{last[k] ?? '-'}</td><td><Delta a={num(first[k])} b={num(last[k])} goodDown={k !== 'chest'} /></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 1 && (
              <div style={{ height: 220, marginTop: 14 }}>
                <ResponsiveContainer>
                  <LineChart data={rows.map((r) => ({ date: r.date.slice(5), weight: num(r.weight), fat: num(r.body_fat), waist: num(r.waist) }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e3e8f2" /><XAxis dataKey="date" fontSize={11} /><YAxis fontSize={11} width={32} domain={['auto', 'auto']} /><Tooltip />
                    <Line dataKey="weight" name="Жин" stroke="#1d4ed8" strokeWidth={2} dot /><Line dataKey="fat" name="Өөх %" stroke="#e11d48" strokeWidth={2} dot /><Line dataKey="waist" name="Бэлхүүс" stroke="#0b1220" strokeWidth={2} dot />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </>
        )}
      </Card>
      <Card title="Ахицын зураг (сар бүр)">
        {photos.length === 0 ? <Empty>Зураг оруулаагүй байна</Empty> : (
          <div className="grid gauto">{photos.map((p) => <div key={p.id}><img src={mediaUrl(p.photo)} alt="" style={{ width: '100%', aspectRatio: '3/4', objectFit: 'cover', borderRadius: 12 }} /><div className="small mut" style={{ textAlign: 'center' }}>{p.date}</div></div>)}</div>
        )}
      </Card>
      {adding && <MeasureModal memberId={memberId} onClose={() => setAdding(false)} onDone={() => { setAdding(false); reload() }} />}
    </div>
  )
}

function MeasureModal({ memberId, onClose, onDone }) {
  const [f, setF] = useState({ date: today(), weight: '', height: '', body_fat: '', chest: '', waist: '', hips: '', note: '' })
  const [file, setFile] = useState(null)
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault()
    try {
      const fd = new FormData()
      Object.entries(f).forEach(([k, v]) => v !== '' && fd.append(k, v))
      if (memberId) fd.append('member', memberId)
      if (file) fd.append('photo', file)
      await api.post('/measurements/', fd)
      toast('Хадгалагдлаа'); onDone()
    } catch (e2) { setErr(errText(e2)) }
  }
  return (
    <Modal title="Биеийн хэмжилт нэмэх" onClose={onClose}>
      {err && <div className="err">{err}</div>}
      <form onSubmit={submit}>
        <Field label="Огноо"><input className="inp" type="date" min={today()} value={f.date} onChange={set('date')} required /></Field>
        <div className="fgrid">{F.map(([k, l]) => <Field key={k} label={l}><input className="inp" type="number" step="0.1" value={f[k]} onChange={set(k)} /></Field>)}</div>
        <Field label="Ахицын зураг"><input type="file" accept="image/*" capture="environment" onChange={(e) => setFile(e.target.files[0])} /></Field>
        <Field label="Тэмдэглэл"><input className="inp" value={f.note} onChange={set('note')} /></Field>
        <button className="btn block">Хадгалах</button>
      </form>
    </Modal>
  )
}

function StudentProgress() {
  const [res, loading] = useFetch(() => api.get('/exam-results/').then((r) => r.data))
  const [dash] = useFetch(() => api.get('/dashboard/').then((r) => r.data))
  if (loading || !dash) return <Spinner />
  return (
    <div className="stack">
      <Card title="Хичээлийн явц"><div className="row spread"><b>{dash.lessons_done}/{dash.lessons_total} хичээл</b><span className="mut">{dash.certificates} сертификат</span></div><Progress value={dash.lessons_done} max={dash.lessons_total} /></Card>
      <Card title="Шалгалтын дүн">
        <Table rows={res || []} empty="Шалгалтын дүн алга" cols={[{ h: 'Шалгалт', r: (r) => r.exam_title }, { h: 'Оноо', r: (r) => r.score }, { h: 'Үр дүн', r: (r) => <Badge tone={r.passed ? 'ok' : 'red'}>{r.passed ? 'Тэнцсэн' : 'Унасан'}</Badge> }]} />
      </Card>
    </div>
  )
}

export default function ProgressPage() {
  const { user } = useAuth()
  return <div className="page"><PageHead title="Ахиц" sub={user.role === 'student' ? 'Шалгалтын мэдээлэл, хичээлийн явц' : 'Биеийн хэмжилтийн харьцуулалт, сарын зураг'} />{user.role === 'student' ? <StudentProgress /> : <BodyProgress />}</div>
}
