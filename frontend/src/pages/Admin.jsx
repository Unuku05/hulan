import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Package, Plus, Save, Send, Trash2 } from 'lucide-react'
import api, { errText, mediaUrl } from '../api'
import { useAuth } from '../auth'
import { Badge, Card, Field, Modal, PageHead, Spinner, Table, Tabs, toast, useFetch } from '../components/ui'
import { ROLE_MN, fdt, money } from '../util'

const CAT = { supplement: 'Нэмэлт бүтээгдэхүүн', clothing: 'Хувцас хэрэгсэл', drink: 'Ус ундаа' }
const COLORS = ['#1d4ed8', '#e11d48', '#0b1220', '#64708a', '#16a34a', '#d97706']

export function ProductsPage() {
  const [rows, loading, reload] = useFetch(() => api.get('/products/').then((r) => r.data))
  const [form, setForm] = useState(null)
  const [err, setErr] = useState('')
  const [file, setFile] = useState(null)
  const open = (p) => { setForm(p || { name: '', category: 'supplement', price: '', stock: 0, description: '', active: true }); setFile(null); setErr('') }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const save = async (e) => {
    e.preventDefault()
    try {
      const fd = new FormData()
      ;['name', 'category', 'price', 'stock', 'description'].forEach((k) => fd.append(k, form[k] ?? ''))
      fd.append('active', form.active ? 'true' : 'false')
      if (file) fd.append('image', file)
      if (form.id) await api.patch(`/products/${form.id}/`, fd); else await api.post('/products/', fd)
      setForm(null); reload()
    } catch (e2) { setErr(errText(e2)) }
  }
  const del = async (p) => { if (confirm(`${p.name} устгах уу?`)) { try { await api.delete(`/products/${p.id}/`); reload() } catch { toast('Захиалгад ашиглагдсан тул устгах боломжгүй. Идэвхгүй болгоно уу.') } } }
  return (
    <div className="page">
      <PageHead title="Бүтээгдэхүүн" sub="Үлдэгдэл, дууссан мэдээлэл, үнэ"><button className="btn" onClick={() => open()}><Plus size={16} /> Бараа нэмэх</button></PageHead>
      <Card>{loading ? <Spinner /> : <Table rows={rows || []} onRow={open} empty="Бараа алга" cols={[
        { h: '', r: (p) => (p.image ? <img src={mediaUrl(p.image)} alt="" style={{ width: 40, height: 40, borderRadius: 8, objectFit: 'cover' }} /> : <Package size={22} />) }, { h: 'Нэр', r: (p) => <b>{p.name}</b> }, { h: 'Ангилал', r: (p) => CAT[p.category] },
        { h: 'Үнэ', r: (p) => money(p.price) }, { h: 'Үлдэгдэл', r: (p) => (p.sold_out ? <Badge tone="red">Дууссан</Badge> : <Badge tone={p.stock <= 3 ? 'warn' : 'gray'}>{p.stock}</Badge>) }, { h: 'Төлөв', r: (p) => <Badge tone={p.active ? 'ok' : 'gray'}>{p.active ? 'Идэвхтэй' : 'Нуусан'}</Badge> },
        { h: '', r: (p) => <button className="iconbtn" onClick={(e) => { e.stopPropagation(); del(p) }}><Trash2 size={15} /></button> },
      ]} />}</Card>
      {form && (
        <Modal title={form.id ? 'Бараа засах' : 'Бараа нэмэх'} onClose={() => setForm(null)}>
          {err && <div className="err">{err}</div>}
          <form onSubmit={save}>
            <Field label="Нэр"><input className="inp" value={form.name} onChange={set('name')} required /></Field>
            <div className="fgrid">
              <Field label="Ангилал"><select className="inp" value={form.category} onChange={set('category')}>{Object.entries(CAT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              <Field label="Үнэ (₮)"><input className="inp" type="number" min="0" value={form.price} onChange={set('price')} required /></Field>
              <Field label="Үлдэгдэл"><input className="inp" type="number" min="0" value={form.stock} onChange={set('stock')} required /></Field>
              <Field label="Төлөв"><select className="inp" value={form.active ? '1' : '0'} onChange={(e) => setForm({ ...form, active: e.target.value === '1' })}><option value="1">Идэвхтэй</option><option value="0">Нуух</option></select></Field>
            </div>
            <Field label="Зураг"><input type="file" accept="image/*" onChange={(e) => setFile(e.target.files[0])} /></Field>
            <Field label="Тайлбар"><textarea className="inp" value={form.description} onChange={set('description')} /></Field>
            <button className="btn block">Хадгалах</button>
          </form>
        </Modal>
      )}
    </div>
  )
}

export function OrdersPage() {
  const [rows, loading, reload] = useFetch(() => api.get('/orders/').then((r) => r.data))
  const OST = { new: ['warn', 'Шинэ'], paid: ['ok', 'Төлөгдсөн'], done: ['ok', 'Хүлээлгэн өгсөн'], cancelled: ['red', 'Цуцлагдсан'] }
  const set = async (o, status) => { try { await api.post(`/orders/${o.id}/set_status/`, { status }); reload() } catch (e) { toast(errText(e)) } }
  return (
    <div className="page">
      <PageHead title="Дэлгүүрийн захиалга" sub="Ирсэн захиалгыг төлөв бүрээр удирдана. Цуцлахад үлдэгдэл буцна" />
      <Card>{loading ? <Spinner /> : <Table rows={rows || []} empty="Захиалга алга" cols={[
        { h: 'Огноо', r: (r) => fdt(r.created_at) }, { h: 'Хэрэглэгч', r: (r) => <b>{r.user_name}</b> }, { h: 'Бараа', r: (r) => r.items.map((i) => `${i.name} ×${i.qty}`).join(', ') }, { h: 'Дүн', r: (r) => money(r.total) },
        { h: 'Төлөв', r: (r) => <select className="inp" style={{ padding: 6, width: 150 }} value={r.status} onChange={(e) => set(r, e.target.value)}>{Object.entries(OST).map(([k, v]) => <option key={k} value={k}>{v[1]}</option>)}</select> },
      ]} />}</Card>
    </div>
  )
}

export function PricesPage() {
  const [kind, setKind] = useState('membership')
  const [rows, loading, reload] = useFetch(() => api.get(`/plans/?kind=${kind}`).then((r) => r.data), [kind])
  const [form, setForm] = useState(null)
  const [err, setErr] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const save = async (e) => {
    e.preventDefault()
    try {
      const b = { kind, months: Number(form.months), price: Number(form.price), discount_percent: Number(form.discount_percent) || 0, with_trainer: !!form.with_trainer, active: form.active !== false }
      if (form.id) await api.patch(`/plans/${form.id}/`, b); else await api.post('/plans/', b)
      setForm(null); reload(); toast('Хадгалагдлаа')
    } catch (e2) { setErr(errText(e2)) }
  }
  const del = async (p) => { if (confirm('Устгах уу?')) { try { await api.delete(`/plans/${p.id}/`); reload() } catch { toast('Ашиглагдсан багцыг идэвхгүй болгоно уу') } } }
  return (
    <div className="page">
      <PageHead title="Төлбөр, үнэ" sub="Гишүүнчлэл, сургалтын үнэ болон хямдрал"><Tabs tabs={[['membership', 'Гишүүнчлэл'], ['course', 'Сургалт']]} value={kind} onChange={setKind} /><button className="btn" onClick={() => { setForm({ months: 1, price: '', discount_percent: 0, with_trainer: false, active: true }); setErr('') }}><Plus size={16} /> Багц нэмэх</button></PageHead>
      <Card>{loading ? <Spinner /> : <Table rows={rows || []} onRow={(r) => { setForm({ ...r }); setErr('') }} empty="Багц алга" cols={[
        { h: 'Хугацаа', r: (r) => <b>{r.months === 12 ? '1 жил' : r.months + ' сар'}</b> }, ...(kind === 'membership' ? [{ h: 'Төрөл', r: (r) => (r.with_trainer ? 'Дасгажуулагчтай' : 'Энгийн') }] : []),
        { h: 'Үнэ', r: (r) => money(r.price) }, { h: 'Хямдрал', r: (r) => (r.discount_percent ? <Badge tone="red">-{r.discount_percent}%</Badge> : '-') }, { h: 'Эцсийн үнэ', r: (r) => <b>{money(r.final_price)}</b> }, { h: 'Төлөв', r: (r) => <Badge tone={r.active ? 'ok' : 'gray'}>{r.active ? 'Идэвхтэй' : 'Идэвхгүй'}</Badge> },
        { h: '', r: (r) => <button className="iconbtn" onClick={(e) => { e.stopPropagation(); del(r) }}><Trash2 size={15} /></button> },
      ]} />}</Card>
      {form && (
        <Modal title={form.id ? 'Багц засах' : 'Багц нэмэх'} onClose={() => setForm(null)}>
          {err && <div className="err">{err}</div>}
          <form onSubmit={save}>
            <div className="fgrid">
              <Field label="Хугацаа"><select className="inp" value={form.months} onChange={set('months')}>{[1, 3, 6, 12].map((m) => <option key={m} value={m}>{m === 12 ? '1 жил' : m + ' сар'}</option>)}</select></Field>
              <Field label="Үнэ (₮)"><input className="inp" type="number" min="0" value={form.price} onChange={set('price')} required /></Field>
              <Field label="Хямдрал (%)"><input className="inp" type="number" min="0" max="100" value={form.discount_percent} onChange={set('discount_percent')} /></Field>
              <Field label="Төлөв"><select className="inp" value={form.active === false ? '0' : '1'} onChange={(e) => setForm({ ...form, active: e.target.value === '1' })}><option value="1">Идэвхтэй</option><option value="0">Идэвхгүй</option></select></Field>
            </div>
            {kind === 'membership' && <Field label="Төрөл"><select className="inp" value={form.with_trainer ? '1' : '0'} onChange={(e) => setForm({ ...form, with_trainer: e.target.value === '1' })}><option value="0">Энгийн</option><option value="1">Дасгажуулагчтай гишүүнчлэл</option></select></Field>}
            <button className="btn block">Хадгалах</button>
          </form>
        </Modal>
      )}
    </div>
  )
}

export function ReportsPage() {
  const [days, setDays] = useState(14)
  const [d, loading] = useFetch(() => api.get(`/reports/?days=${days}`).then((r) => r.data), [days])
  const MT = { cash: 'Бэлэн', card: 'Карт', qpay: 'QPay', '': 'Бусад' }
  return (
    <div className="page">
      <PageHead title="Тайлан" sub="Ирц, орлого, борлуулалт, хэрэглэгчид"><Tabs tabs={[[7, '7 хоног'], [14, '14 хоног'], [30, '30 хоног']]} value={days} onChange={setDays} /></PageHead>
      {loading || !d ? <Spinner /> : (
        <div className="stack">
          <div className="grid g2">
            <Card title="Ирц"><div style={{ height: 240 }}><ResponsiveContainer><LineChart data={d.series}><CartesianGrid strokeDasharray="3 3" stroke="#e3e8f2" /><XAxis dataKey="date" tickFormatter={(x) => x.slice(5)} fontSize={11} /><YAxis allowDecimals={false} fontSize={11} width={28} /><Tooltip /><Line dataKey="attendance" name="Ирц" stroke="#1d4ed8" strokeWidth={2} dot={false} /></LineChart></ResponsiveContainer></div></Card>
            <Card title="Орлого"><div style={{ height: 240 }}><ResponsiveContainer><BarChart data={d.series}><CartesianGrid strokeDasharray="3 3" stroke="#e3e8f2" /><XAxis dataKey="date" tickFormatter={(x) => x.slice(5)} fontSize={11} /><YAxis fontSize={11} width={48} /><Tooltip formatter={(v) => money(v)} /><Legend /><Bar dataKey="revenue" name="Гишүүнчлэл" stackId="a" fill="#1d4ed8" /><Bar dataKey="shop" name="Дэлгүүр" stackId="a" fill="#e11d48" /></BarChart></ResponsiveContainer></div></Card>
          </div>
          <div className="grid g2">
            <Card title="Төлбөрийн төрөл">{d.by_method.length === 0 ? <div className="empty">Мэдээлэл алга</div> : <div style={{ height: 220 }}><ResponsiveContainer><PieChart><Pie data={d.by_method.map((m) => ({ name: MT[m.method], value: m.sum }))} dataKey="value" innerRadius={50} outerRadius={80} label>{d.by_method.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip formatter={(v) => money(v)} /><Legend /></PieChart></ResponsiveContainer></div>}</Card>
            <Card title="Хамгийн их зарагдсан"><Table rows={d.top_products} empty="Борлуулалт алга" cols={[{ h: 'Бараа', r: (r) => r.name }, { h: 'Зарагдсан', r: (r) => r.sold }, { h: 'Үлдэгдэл', r: (r) => r.stock }]} /></Card>
          </div>
          <Card title="Хэрэглэгчийн тоо"><div className="row">{d.role_counts.map((r) => <Badge key={r.role}>{ROLE_MN[r.role]}: {r.c}</Badge>)}</div></Card>
        </div>
      )}
    </div>
  )
}

export function SettingsPage() {
  const { brand, loadBrand } = useAuth()
  const [f, setF] = useState({ ...brand })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const save = async (e) => { e.preventDefault(); try { await api.put('/settings/', f); await loadBrand(); toast('Хадгалагдлаа') } catch (e2) { toast(errText(e2)) } }
  const fields = [['gym_name', 'Фитнессийн нэр'], ['slogan', 'Уриа'], ['phone', 'Утас'], ['email', 'Имэйл'], ['address', 'Хаяг'], ['open_hours', 'Ажлын цаг'], ['facebook', 'Facebook холбоос'], ['instagram', 'Instagram холбоос']]
  return (
    <div className="page">
      <PageHead title="Тохиргоо" sub="Фитнессийн мэдээлэл — нэвтрэх хуудас, профайлд харагдана" />
      <Card><form onSubmit={save}><div className="fgrid">{fields.map(([k, l]) => <Field key={k} label={l}><input className="inp" value={f[k] || ''} onChange={set(k)} /></Field>)}</div><button className="btn"><Save size={16} /> Хадгалах</button></form></Card>
    </div>
  )
}

export function AuditPage() {
  const [rows, loading] = useFetch(() => api.get('/audit/').then((r) => r.data))
  return (
    <div className="page">
      <PageHead title="Audit log" sub="Системд хийгдсэн үйлдлүүд" />
      <Card>{loading ? <Spinner /> : <Table rows={rows || []} empty="Бүртгэл алга" cols={[{ h: 'Цаг', r: (r) => fdt(r.created_at) }, { h: 'Хэрэглэгч', r: (r) => r.user_name || '-' }, { h: 'Үйлдэл', r: (r) => <Badge>{r.action}</Badge> }, { h: 'Дэлгэрэнгүй', r: (r) => r.detail }]} />}</Card>
    </div>
  )
}

export function NotificationsPage() {
  const { user } = useAuth()
  const [rows, loading, reload] = useFetch(() => api.get('/notifications/').then((r) => r.data))
  const [f, setF] = useState({ role: '', title: '', body: '' })
  const send = async (e) => {
    e.preventDefault()
    try { const { data } = await api.post('/notifications/broadcast/', f); toast(`${data.sent} хэрэглэгчид илгээгдлээ`); setF({ role: '', title: '', body: '' }); reload() } catch (e2) { toast(errText(e2)) }
  }
  return (
    <div className="page">
      <PageHead title="Мэдэгдэл" sub="Хугацаа дууссан, хямдрал, шалгалт, хөтөлбөр шинэчлэгдсэн мэдэгдлүүд" />
      <div className="grid g2" style={{ alignItems: 'start' }}>
        {user.role === 'admin' && (
          <Card title="Мэдэгдэл илгээх (хямдрал, зар)">
            <form onSubmit={send}>
              <Field label="Хэнд"><select className="inp" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="">Бүгдэд</option>{['member', 'student', 'trainer', 'teacher', 'reception'].map((r) => <option key={r} value={r}>{ROLE_MN[r]}</option>)}</select></Field>
              <Field label="Гарчиг"><input className="inp" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required /></Field>
              <Field label="Агуулга"><textarea className="inp" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
              <button className="btn"><Send size={16} /> Илгээх</button>
            </form>
          </Card>
        )}
        <Card title="Миний мэдэгдэл">{loading ? <Spinner /> : !rows?.length ? <div className="empty">Мэдэгдэл алга</div> : rows.map((n) => <div className="li" key={n.id}><div className="grow"><b>{n.title}</b><span className="small mut">{n.body}</span><span className="small mut">{fdt(n.created_at)}</span></div>{!n.is_read && <Badge tone="red">Шинэ</Badge>}</div>)}</Card>
      </div>
    </div>
  )
}
