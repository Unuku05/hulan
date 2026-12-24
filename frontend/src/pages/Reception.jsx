import { useEffect, useState } from 'react'
import { AlertTriangle, LogIn, LogOut, Search } from 'lucide-react'
import api, { errText } from '../api'
import { Avatar, Badge, Card, Empty, Field, Modal, PageHead, Spinner, Table, Tabs, toast, useFetch } from '../components/ui'
import { addMonths, fdt, ftime, money, today } from '../util'

const MT = [['cash', 'Бэлэн мөнгө'], ['card', 'Карт'], ['qpay', 'QPay']]

// Өдрийн ирц
export function AttendancePage() {
  const [open, setOpen] = useState(false)
  const [rows, loading] = useFetch(() => api.get('/attendance/?today=1').then((r) => r.data))
  const [sel, setSel] = useState(null)
  const list = (rows || []).filter((r) => !open || !r.check_out)
  return (
    <div className="page">
      <PageHead title="Өдрийн ирц" sub="Өнөөдөр ирсэн хүмүүс, локерийн дугаар. Хугацаа дуусах гэж буй гишүүн улаанаар харагдана">
        <Tabs tabs={[['all', 'Бүгд'], ['open', 'Дотор байгаа']]} value={open ? 'open' : 'all'} onChange={(v) => setOpen(v === 'open')} />
      </PageHead>
      <Card>
        {loading ? <Spinner /> : <Table rows={list} empty="Өнөөдөр ирц бүртгэгдээгүй" onRow={setSel} rowClass={(r) => (r.days_left !== null && r.days_left <= 1 ? 'expiring' : '')}
          cols={[{ h: 'Код', r: (r) => r.member_code }, { h: 'Нэр', r: (r) => <b>{r.member_name}</b> }, { h: 'Локер', r: (r) => r.locker_number ?? '-' }, { h: 'Ирсэн', r: (r) => ftime(r.check_in) }, { h: 'Гарсан', r: (r) => (r.check_out ? ftime(r.check_out) : <Badge tone="ok">Дотор</Badge>) },
            { h: 'Үлдсэн хоног', r: (r) => (r.days_left === null ? '-' : <Badge tone={r.days_left <= 1 ? 'red' : 'gray'}>{Math.max(r.days_left, 0)}</Badge>) }]} />}
      </Card>
      {sel && <MemberModal id={sel.member} onClose={() => setSel(null)} />}
    </div>
  )
}

export function MemberModal({ id, onClose }) {
  const [u] = useFetch(() => api.get(`/users/${id}/`).then((r) => r.data), [id])
  const [ms] = useFetch(() => api.get(`/memberships/?user=${id}`).then((r) => r.data), [id])
  const [att] = useFetch(() => api.get(`/attendance/?member=${id}`).then((r) => r.data.slice(0, 8)), [id])
  return (
    <Modal title="Гишүүний мэдээлэл" onClose={onClose}>
      {!u ? <Spinner /> : (
        <div className="stack">
          <div className="row"><Avatar user={u} large /><div><h2>{u.full_name}</h2><div className="mut">{u.code} · {u.phone}</div><div className="small mut">{u.email}</div>{u.assigned_name && <div className="small">Дасгажуулагч: <b>{u.assigned_name}</b></div>}</div></div>
          <div><b>Гишүүнчлэл</b>{(ms || []).slice(0, 3).map((m) => <div key={m.id} className="li"><div className="grow">{m.start_date} → {m.end_date}</div><Badge tone={m.days_left <= 1 ? 'red' : 'ok'}>{Math.max(m.days_left, 0)} хоног</Badge></div>)}{!ms?.length && <Empty>Гишүүнчлэл алга</Empty>}</div>
          <div><b>Сүүлийн ирц</b>{(att || []).map((a) => <div key={a.id} className="li"><div className="grow">{fdt(a.check_in)}</div><span className="mut">Локер {a.locker_number ?? '-'}</span></div>)}</div>
        </div>
      )}
    </Modal>
  )
}

function MemberSearch({ onPick, placeholder = 'Нэр эсвэл кодоор хайх' }) {
  const [q, setQ] = useState('')
  const [rows] = useFetch(() => (q.length >= 1 ? api.get(`/users/?role=member&q=${encodeURIComponent(q)}`).then((r) => r.data.slice(0, 8)) : []), [q])
  return (
    <div>
      <div style={{ position: 'relative' }}><Search size={16} style={{ position: 'absolute', left: 12, top: 13, color: 'var(--mut)' }} /><input className="inp" style={{ paddingLeft: 36 }} placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {(rows || []).map((m) => <div key={m.id} className="li" style={{ cursor: 'pointer' }} onClick={() => onPick(m)}><Avatar user={m} /><div className="grow"><b>{m.full_name}</b><span className="small mut">{m.code} · {m.phone}</span></div></div>)}
    </div>
  )
}

// Ирц бүртгэх / гарах
export function CheckInPage() {
  const [mode, setMode] = useState('in')
  const [member, setMember] = useState(null)
  const [locker, setLocker] = useState(null)
  const [lockers, , reloadL] = useFetch(() => api.get('/lockers/').then((r) => r.data))
  const [inside, loadingInside, reloadInside] = useFetch(() => api.get('/attendance/?open=1').then((r) => r.data))
  const [ms, setMs] = useState(null)
  const [err, setErr] = useState('')
  const [checkingOut, setCheckingOut] = useState(null)
  const pick = async (m) => { setMember(m); setErr(''); setLocker(null); const { data } = await api.get(`/memberships/?user=${m.id}`); setMs(data[0] || null) }
  const reset = () => { setMember(null); setMs(null); setLocker(null) }
  const go = async () => {
    setErr('')
    try {
      if (mode === 'in') await api.post('/attendance/check_in/', { member: member.id, locker })
      else await api.post('/attendance/check_out/', { member: member.id })
      toast(mode === 'in' ? 'Ирц бүртгэгдлээ' : 'Гарсан, локер сул боллоо'); reset(); reloadL(); reloadInside()
    } catch (e) { setErr(errText(e)) }
  }
  const checkOut = async (attendance) => {
    setCheckingOut(attendance.id)
    try {
      await api.post('/attendance/check_out/', { member: attendance.member })
      toast(`${attendance.member_name} гарсан, локер ${attendance.locker_number} сул боллоо`)
      reloadInside(); reloadL()
      if (member?.id === attendance.member) reset()
    } catch (e) { toast(errText(e)) }
    finally { setCheckingOut(null) }
  }
  const free = (lockers || []).filter((l) => l.status === 'free')
  const expired = ms && ms.days_left < 0
  return (
    <div className="page">
      <PageHead title="Ирц бүртгэх" sub="Нэр эсвэл кодоор хайж ирц, локер бүртгэнэ"><Tabs tabs={[['in', 'Ирэх'], ['out', 'Гарах']]} value={mode} onChange={(m) => { setMode(m); reset() }} /></PageHead>
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <Card title={mode === 'in' ? 'Гишүүн хайх' : 'Локер авсан, дотор байгаа гишүүд'}>
          {mode === 'in' ? <MemberSearch onPick={pick} /> : loadingInside ? <Spinner /> : (
            <div className="stack">
              {(inside || []).filter((a) => a.locker_number != null).length ? (inside || []).filter((a) => a.locker_number != null).map((a) => (
                <button key={a.id} className="li" style={{ width: '100%', border: 0, background: 'transparent', textAlign: 'left', cursor: 'pointer' }} onClick={() => checkOut(a)} disabled={checkingOut !== null}>
                  <Avatar user={{ full_name: a.member_name }} />
                  <span className="grow"><b>{a.member_name}</b><span className="small mut">{a.member_code} · ирсэн {ftime(a.check_in)}</span></span>
                  <Badge tone="red">Локер {a.locker_number}</Badge>
                  <span className="btn red sm">{checkingOut === a.id ? 'Бүртгэж байна…' : 'Гарсан'}</span>
                </button>
              )) : <Empty>Локер авсан, дотор байгаа хүн алга</Empty>}
            </div>
          )}
        </Card>
        <Card title={member ? member.full_name : 'Сонгосон гишүүн'}>
          {!member ? <Empty>Гишүүнээ сонгоно уу</Empty> : (
            <div className="stack">
              {err && <div className="err">{err}</div>}
              <div className="row"><Avatar user={member} /><div><b>{member.full_name}</b><div className="small mut">{member.code} · {member.phone}</div></div></div>
              {ms ? <div className="row spread"><span>Хугацаа: {ms.start_date} → {ms.end_date}</span><Badge tone={ms.days_left <= 1 ? 'red' : 'ok'}>{Math.max(ms.days_left, 0)} хоног</Badge></div> : <div className="err">Гишүүнчлэл байхгүй</div>}
              {expired && <div className="err"><AlertTriangle size={14} /> Хугацаа дууссан — төлбөр төлүүлнэ үү</div>}
              {mode === 'in' && (
                <Field label={`Локер сонгох (${free.length} сул)`}>
                  <div className="row">{free.map((l) => <button key={l.id} className={'chip' + (locker === l.id ? ' on' : '')} onClick={() => setLocker(l.id)}>{l.number}</button>)}</div>
                </Field>
              )}
              <button className={'btn ' + (mode === 'in' ? '' : 'red')} onClick={go} disabled={mode === 'in' && (expired || !ms)}>{mode === 'in' ? <><LogIn size={16} /> Ирц бүртгэх</> : <><LogOut size={16} /> Гарсан · локер сул болгох</>}</button>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

// Локерийн төлөв
export function LockersPage({ canEdit = true }) {
  const [rows, loading, reload] = useFetch(() => api.get('/lockers/').then((r) => r.data))
  const [num, setNum] = useState('')
  const set = async (l, status) => { try { await api.patch(`/lockers/${l.id}/`, { status }); reload() } catch (e) { toast(errText(e)) } }
  const add = async (e) => { e.preventDefault(); try { await api.post('/lockers/', { number: Number(num) }); setNum(''); reload() } catch (e2) { toast(errText(e2)) } }
  const tone = { free: 'ok', occupied: 'red', repair: 'warn' }, lab = { free: 'Сул', occupied: 'Эзэнтэй', repair: 'Засвартай' }
  const cnt = (s) => (rows || []).filter((l) => l.status === s).length
  return (
    <div className="page">
      <PageHead title="Локерийн төлөв" sub={`Сул ${cnt('free')} · Эзэнтэй ${cnt('occupied')} · Засвартай ${cnt('repair')}`}>
        <form className="row" onSubmit={add}><input className="inp" style={{ width: 110 }} type="number" min="1" placeholder="Дугаар" value={num} onChange={(e) => setNum(e.target.value)} required /><button className="btn sm">Локер нэмэх</button></form>
      </PageHead>
      {loading ? <Spinner /> : (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(120px,1fr))' }}>
          {rows.map((l) => (
            <div key={l.id} className="card" style={{ padding: 12 }}>
              <div className="row spread"><b style={{ fontSize: 20 }}>{l.number}</b><Badge tone={tone[l.status]}>{lab[l.status]}</Badge></div>
              <div className="small mut" style={{ minHeight: 18 }}>{l.holder || ''}</div>
              {canEdit && l.status !== 'occupied' && <select className="inp" style={{ marginTop: 6, padding: 6 }} value={l.status} onChange={(e) => set(l, e.target.value)}><option value="free">Сул</option><option value="repair">Засвартай</option></select>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// Төлбөрийн хүсэлт
export function PayRequestsPage() {
  const [st, setSt] = useState('pending')
  const [rows, loading, reload] = useFetch(() => api.get(`/payments/?status=${st}`).then((r) => r.data), [st])
  const [sel, setSel] = useState(null)
  const [method, setMethod] = useState('cash')
  const pay = async () => { try { await api.post(`/payments/${sel.id}/pay/`, { method }); toast('Төлбөр баталгаажлаа'); setSel(null); reload() } catch (e) { toast(errText(e)) } }
  const rej = async () => { if (confirm('Татгалзах уу?')) { await api.post(`/payments/${sel.id}/reject/`); setSel(null); reload() } }
  return (
    <div className="page">
      <PageHead title="Төлбөрийн хүсэлт" sub="Ирсэн хүсэлт дээр дарж төлбөрийн төрлөө сонгоно"><Tabs tabs={[['pending', 'Хүлээгдэж буй'], ['paid', 'Төлөгдсөн'], ['rejected', 'Татгалзсан']]} value={st} onChange={setSt} /></PageHead>
      <Card>{loading ? <Spinner /> : <Table rows={rows} onRow={st === 'pending' ? setSel : undefined} empty="Хүсэлт алга" cols={[{ h: 'Огноо', r: (r) => fdt(r.created_at) }, { h: 'Код', r: (r) => r.user_code }, { h: 'Нэр', r: (r) => <b>{r.user_name}</b> }, { h: 'Багц', r: (r) => r.plan_label }, { h: 'Хугацаа', r: (r) => `${r.start_date} → ${r.end_date}` }, { h: 'Дүн', r: (r) => money(r.amount) }]} />}</Card>
      {sel && (
        <Modal title="Төлбөр хүлээн авах" onClose={() => setSel(null)}>
          <div className="stack">
            <div><b>{sel.user_name}</b> <span className="mut">{sel.user_code}</span><div>{sel.plan_label} · {sel.start_date} → {sel.end_date}</div><div className="price">{money(sel.amount)}</div></div>
            <Field label="Төлбөрийн төрөл"><div className="row">{MT.map(([k, l]) => <button key={k} className={'chip' + (method === k ? ' on' : '')} onClick={() => setMethod(k)}>{l}</button>)}</div></Field>
            <div className="row"><button className="btn grow" onClick={pay}>Төлбөр авсан</button><button className="btn ghost" onClick={rej}>Татгалзах</button></div>
          </div>
        </Modal>
      )}
    </div>
  )
}

// Төлбөр: хугацаа дууссан гишүүд + шууд бүртгэх
export function BillingPage() {
  const [rows, loading, reload] = useFetch(() => api.get('/memberships/?expired=1').then((r) => r.data))
  const [plans] = useFetch(() => api.get('/plans/?kind=membership').then((r) => r.data))
  const [target, setTarget] = useState(null)
  const [search, setSearch] = useState(false)
  // Сүүлийн гишүүнчлэлтэй нь л хугацаа дууссан гэж үзэж, давхардлыг арилгана
  const uniq = Object.values((rows || []).reduce((a, r) => { if (!a[r.user] || a[r.user].end_date < r.end_date) a[r.user] = r; return a }, {}))
  return (
    <div className="page">
      <PageHead title="Төлбөр" sub="Хугацаа дууссан гишүүд. Төлбөр авч хугацааг сунгана"><button className="btn" onClick={() => setSearch(true)}>Гишүүн хайж төлбөр авах</button></PageHead>
      <Card>{loading ? <Spinner /> : <Table rows={uniq} onRow={(r) => setTarget({ id: r.user, full_name: r.user_name, code: r.user_code })} empty="Хугацаа дууссан гишүүн алга" cols={[{ h: 'Код', r: (r) => r.user_code }, { h: 'Нэр', r: (r) => <b>{r.user_name}</b> }, { h: 'Дууссан', r: (r) => r.end_date }, { h: 'Хоног', r: (r) => <Badge tone="red">{Math.abs(r.days_left)} хоног өнгөрсөн</Badge> }]} />}</Card>
      {search && <Modal title="Гишүүн хайх" onClose={() => setSearch(false)}><MemberSearch onPick={(m) => { setSearch(false); setTarget(m) }} /></Modal>}
      {target && <ChargeModal member={target} plans={plans || []} onClose={() => setTarget(null)} onDone={() => { setTarget(null); reload() }} />}
    </div>
  )
}

function ChargeModal({ member, plans, onClose, onDone }) {
  const [tr, setTr] = useState(false)
  const [pid, setPid] = useState(null)
  const [start, setStart] = useState(today())
  const [method, setMethod] = useState('cash')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [qr, setQr] = useState(null)
  const plan = plans.find((p) => p.id === pid)
  const submit = async () => {
    setErr('')
    setBusy(true)
    try {
      const { data } = await api.post('/payments/', { plan: pid, start_date: start, user: member.id })
      if (method === 'qpay') {
        const response = await api.post(`/payments/${data.id}/create_qr/`)
        setQr({ paymentId: data.id, ...response.data })
      } else {
        await api.post(`/payments/${data.id}/pay/`, { method })
        toast('Төлбөр бүртгэгдлээ'); onDone()
      }
    } catch (e) { setErr(errText(e)) }
    finally { setBusy(false) }
  }
  useEffect(() => {
    if (!qr) return undefined
    let active = true
    let timer
    const check = async () => {
      try {
        const { data } = await api.post(`/payments/${qr.paymentId}/check_qr/`, { qr_token: qr.qr_token })
        if (!active) return
        if (data.is_paid) {
          await api.post(`/payments/${qr.paymentId}/pay/`, { method: 'qpay' })
          if (active) { toast('QPay төлбөр амжилттай бүртгэгдлээ'); onDone() }
          return
        }
      } catch (e) {
        if (active) setErr(errText(e))
      }
      if (active) timer = setTimeout(check, 4000)
    }
    timer = setTimeout(check, 4000)
    return () => { active = false; clearTimeout(timer) }
  }, [qr, onDone])
  return (
    <Modal title={`Төлбөр · ${member.full_name}`} onClose={onClose}>
      {err && <div className="err">{err}</div>}
      {!qr ? <>
        <div className="row" style={{ marginBottom: 12 }}><button className={'chip' + (!tr ? ' on' : '')} onClick={() => setTr(false)}>Энгийн</button><button className={'chip' + (tr ? ' on' : '')} onClick={() => setTr(true)}>Дасгажуулагчтай</button></div>
        <div className="grid g2">{plans.filter((p) => p.with_trainer === tr).map((p) => <button key={p.id} className={'plan' + (pid === p.id ? ' on' : '')} onClick={() => setPid(p.id)}><b>{p.months === 12 ? '1 жил' : p.months + ' сар'}</b><div className="price">{money(p.final_price)}</div></button>)}</div>
        {plan && <div style={{ marginTop: 12 }}><div className="fgrid"><Field label="Эхлэх огноо"><input className="inp" type="date" min={today()} value={start} onChange={(e) => setStart(e.target.value)} /></Field><Field label="Дуусах (автомат)"><input className="inp" disabled value={addMonths(start, plan.months)} /></Field></div>
          <Field label="Төлбөрийн төрөл"><div className="row">{MT.map(([k, l]) => <button key={k} className={'chip' + (method === k ? ' on' : '')} onClick={() => setMethod(k)}>{l}</button>)}</div></Field>
          <button className="btn block" onClick={submit} disabled={busy}>{busy ? 'Боловсруулж байна…' : method === 'qpay' ? `${money(plan.final_price)} · QR үүсгэх` : `${money(plan.final_price)} авсан`}</button></div>}
      </> : <div className="stack" style={{ alignItems: 'center', textAlign: 'center' }}>
        <b>QPay нэхэмжлэл · {money(plan?.final_price)}</b>
        <img src={`data:image/png;base64,${qr.qr_image}`} alt="Төлбөрийн QR" style={{ width: 260, maxWidth: '100%', imageRendering: 'auto' }} />
        <span className="small mut">Төлбөрийг хүлээж байна. Автоматаар шалгаж байна…</span>
      </div>}
    </Modal>
  )
}
