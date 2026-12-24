import { useState } from 'react'
import { Check } from 'lucide-react'
import api, { errText } from '../api'
import { useAuth } from '../auth'
import { Badge, Card, Empty, Field, PageHead, Spinner, Table, toast, useFetch } from '../components/ui'
import { addMonths, fdt, money, today } from '../util'

const ST = { pending: ['warn', 'Хүлээгдэж буй'], paid: ['ok', 'Төлөгдсөн'], rejected: ['red', 'Татгалзсан'] }
const MT = { cash: 'Бэлэн', card: 'Карт', qpay: 'QPay' }

export default function Pay() {
  const { user } = useAuth()
  const isMember = user.role === 'member'
  const [plans, ploading] = useFetch(() => api.get(`/plans/?kind=${isMember ? 'membership' : 'course'}`).then((r) => r.data))
  const [hist, , reloadHist] = useFetch(() => api.get('/payments/').then((r) => r.data))
  const [ms] = useFetch(() => api.get('/memberships/').then((r) => r.data))
  const [trainerGroup, setTG] = useState(false)
  const [sel, setSel] = useState(null)
  const [start, setStart] = useState(today())
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  if (ploading) return <div className="page"><Spinner /></div>
  const shown = (plans || []).filter((p) => !isMember || p.with_trainer === trainerGroup)
  const plan = (plans || []).find((p) => p.id === sel)
  const end = plan && start ? addMonths(start, plan.months) : null
  const current = ms?.[0]

  const submit = async () => {
    setErr(''); setBusy(true)
    try {
      await api.post('/payments/', { plan: sel, start_date: start })
      toast('Хүсэлт илгээгдлээ. Ресепшинд очиж төлбөрөө төлнө үү'); setSel(null); reloadHist()
    } catch (e) { setErr(errText(e)) } finally { setBusy(false) }
  }

  return (
    <div className="page">
      <PageHead title="Төлбөр" sub={isMember ? 'Гишүүнчлэлийн багц сонгож хугацаагаа сунгана' : 'Сургалтын багц сонгоно'} />
      {current && <Card><div className="row spread"><div><b>Одоогийн хугацаа</b><div className="mut small">{current.start_date} → {current.end_date}</div></div><Badge tone={current.days_left <= 1 ? 'red' : 'ok'}>{Math.max(current.days_left, 0)} хоног үлдсэн</Badge></div></Card>}
      {isMember && (
        <div className="row" style={{ margin: '14px 0' }}>
          <button className={'chip' + (!trainerGroup ? ' on' : '')} onClick={() => { setTG(false); setSel(null) }}>Энгийн (өөрөө дасгалжих)</button>
          <button className={'chip' + (trainerGroup ? ' on' : '')} onClick={() => { setTG(true); setSel(null) }}>Гишүүнчлэл (дасгажуулагчтай)</button>
        </div>
      )}
      {isMember && trainerGroup && <div className="okmsg">Дасгажуулагчтай гишүүнчлэлд орохдоо ресепшинд очиж бүртгэл үүсгэнэ. Танд дасгажуулагч оноогдож, дасгал хоолны төлөвлөгөөг тань оруулна.</div>}
      <div className="grid gauto">
        {shown.length === 0 && <Empty>Багц алга</Empty>}
        {shown.map((p) => (
          <button key={p.id} className={'plan' + (sel === p.id ? ' on' : '')} onClick={() => setSel(p.id)}>
            <div className="row spread"><b style={{ fontSize: 18 }}>{p.months === 12 ? '1 жил' : `${p.months} сар`}</b>{p.discount_percent > 0 && <Badge tone="red">-{p.discount_percent}%</Badge>}</div>
            {p.discount_percent > 0 && <div className="old">{money(p.price)}</div>}
            <div className="price">{money(p.final_price)}</div>
          </button>
        ))}
      </div>
      {plan && (
        <Card title="Эхлэх огноо сонгох" className="">
          {err && <div className="err">{err}</div>}
          <div className="fgrid">
            <Field label="Эхлэх огноо (өнөөдрөөс хойш)"><input className="inp" type="date" min={today()} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
            <Field label="Дуусах огноо (автомат)"><input className="inp" value={end || ''} disabled /></Field>
          </div>
          <div className="row spread"><div><span className="mut">Төлөх дүн: </span><b style={{ fontSize: 20 }}>{money(plan.final_price)}</b></div><button className="btn red" disabled={busy || !start || start < today()} onClick={submit}><Check size={16} /> Төлбөрийн хүсэлт илгээх</button></div>
          <div className="small mut" style={{ marginTop: 8 }}>Хүсэлт илгээсний дараа ресепшин дээр бэлэн мөнгө, карт эсвэл QPay-ээр төлж баталгаажуулна.</div>
        </Card>
      )}
      <Card title="Төлбөрийн түүх">
        <Table rows={hist || []} empty="Түүх алга" cols={[
          { h: 'Огноо', r: (r) => fdt(r.created_at) }, { h: 'Багц', r: (r) => r.plan_label }, { h: 'Хугацаа', r: (r) => `${r.start_date} → ${r.end_date}` },
          { h: 'Дүн', r: (r) => money(r.amount) }, { h: 'Төрөл', r: (r) => MT[r.method] || '-' }, { h: 'Төлөв', r: (r) => <Badge tone={ST[r.status][0]}>{ST[r.status][1]}</Badge> },
        ]} />
      </Card>
    </div>
  )
}
