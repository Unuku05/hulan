import { useState } from 'react'
import { Minus, Package, Plus, ShoppingCart } from 'lucide-react'
import api, { errText, mediaUrl } from '../api'
import { Badge, Card, Empty, Modal, PageHead, Spinner, Tabs, Table, toast, useFetch } from '../components/ui'
import { fdt, money } from '../util'

const CATS = [['', 'Бүгд'], ['supplement', 'Нэмэлт бүтээгдэхүүн'], ['clothing', 'Хувцас хэрэгсэл'], ['drink', 'Ус ундаа']]
const OST = { new: ['warn', 'Шинэ'], paid: ['ok', 'Төлөгдсөн'], done: ['ok', 'Хүлээлгэн өгсөн'], cancelled: ['red', 'Цуцлагдсан'] }

export default function Shop() {
  const [cat, setCat] = useState('')
  const [tab, setTab] = useState('shop')
  const [cart, setCart] = useState({})
  const [open, setOpen] = useState(false)
  const [items, loading, reload] = useFetch(() => api.get('/products/' + (cat ? `?category=${cat}` : '')).then((r) => r.data), [cat])
  const [orders, , reloadOrders] = useFetch(() => api.get('/orders/').then((r) => r.data))
  const [err, setErr] = useState('')

  const add = (p, n = 1) => setCart((c) => {
    const q = Math.max(0, Math.min(p.stock, (c[p.id]?.qty || 0) + n))
    const next = { ...c }
    if (q === 0) delete next[p.id]; else next[p.id] = { p, qty: q }
    return next
  })
  const lines = Object.values(cart)
  const total = lines.reduce((s, l) => s + l.p.price * l.qty, 0)
  const count = lines.reduce((s, l) => s + l.qty, 0)

  const order = async () => {
    setErr('')
    try {
      await api.post('/orders/', { items: lines.map((l) => ({ product: l.p.id, qty: l.qty })) })
      toast('Захиалга илгээгдлээ. Ресепшинд очиж аваарай'); setCart({}); setOpen(false); reload(); reloadOrders()
    } catch (e) { setErr(errText(e)) }
  }

  return (
    <div className="page">
      <PageHead title="Дэлгүүр" sub="Нэмэлт бүтээгдэхүүн, хувцас хэрэгсэл, ус ундаа">
        <Tabs tabs={[['shop', 'Бараа'], ['orders', 'Миний захиалга']]} value={tab} onChange={setTab} />
        <button className="btn red" onClick={() => setOpen(true)} disabled={!count}><ShoppingCart size={16} /> Сагс ({count})</button>
      </PageHead>
      {tab === 'shop' ? (
        <>
          <div className="row" style={{ marginBottom: 14 }}>{CATS.map(([k, l]) => <button key={k} className={'chip' + (cat === k ? ' on' : '')} onClick={() => setCat(k)}>{l}</button>)}</div>
          {loading ? <Spinner /> : !items?.length ? <Empty>Бараа алга</Empty> : (
            <div className="grid gauto">
              {items.map((p) => (
                <div className="card prod" key={p.id}>
                  <div className="img">{p.image ? <img src={mediaUrl(p.image)} alt="" /> : <Package size={40} />}</div>
                  <b>{p.name}</b>
                  <div className="row spread"><span className="price">{money(p.price)}</span>{p.sold_out ? <Badge tone="red">Дууссан</Badge> : <Badge tone={p.stock <= 3 ? 'warn' : 'gray'}>Үлдэгдэл {p.stock}</Badge>}</div>
                  <button className="btn" disabled={p.sold_out || (cart[p.id]?.qty || 0) >= p.stock} onClick={() => add(p)}><Plus size={16} /> Сагсанд</button>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <Card><Table rows={orders || []} empty="Захиалга алга" cols={[{ h: 'Огноо', r: (r) => fdt(r.created_at) }, { h: 'Бараа', r: (r) => r.items.map((i) => `${i.name} ×${i.qty}`).join(', ') }, { h: 'Дүн', r: (r) => money(r.total) }, { h: 'Төлөв', r: (r) => <Badge tone={OST[r.status][0]}>{OST[r.status][1]}</Badge> }]} /></Card>
      )}
      {open && (
        <Modal title="Сагс" onClose={() => setOpen(false)}>
          {err && <div className="err">{err}</div>}
          {lines.map(({ p, qty }) => (
            <div className="li" key={p.id}>
              <div className="grow"><b>{p.name}</b><span className="small mut">{money(p.price)}</span></div>
              <button className="iconbtn" onClick={() => add(p, -1)}><Minus size={14} /></button><b>{qty}</b><button className="iconbtn" onClick={() => add(p, 1)}><Plus size={14} /></button>
            </div>
          ))}
          <div className="row spread" style={{ margin: '14px 0' }}><b>Нийт</b><b className="price">{money(total)}</b></div>
          <button className="btn red block" onClick={order}>Захиалга өгөх</button>
          <div className="small mut" style={{ marginTop: 8 }}>Төлбөрийг ресепшин дээр төлж бараагаа авна.</div>
        </Modal>
      )}
    </div>
  )
}
