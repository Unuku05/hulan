import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapPin, Phone } from 'lucide-react'
import api, { errText } from '../api'
import { useAuth } from '../auth'
import { Avatar, Badge, Card, Facebook, Field, Instagram, PageHead, Table, toast, useFetch } from '../components/ui'
import { ROLE_MN, fdt, ftime } from '../util'

export default function Profile() {
  const { user, setUser, brand, logout } = useAuth()
  const nav = useNavigate()
  const [f, setF] = useState({ first_name: user.first_name, last_name: user.last_name, phone: user.phone, birth_date: user.birth_date || '', gender: user.gender, goal: user.goal, bio: user.bio })
  const [file, setFile] = useState(null)
  const [err, setErr] = useState('')
  const [c, setC] = useState({ username: user.username, old_password: '', new_password: '' })
  const [cerr, setCerr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const [att] = useFetch(() => (user.role === 'member' ? api.get(`/attendance/?member=${user.id}`).then((r) => r.data.slice(0, 15)) : []), [user.id])

  const save = async (e) => {
    e.preventDefault(); setErr('')
    try {
      const fd = new FormData()
      Object.entries(f).forEach(([k, v]) => v !== '' && v !== null && fd.append(k, v))
      if (file) fd.append('avatar', file)
      const { data } = await api.patch('/auth/me/', fd)
      setUser(data); toast('Хадгалагдлаа')
    } catch (e2) { setErr(errText(e2)) }
  }
  const changeCred = async (e) => {
    e.preventDefault(); setCerr('')
    try {
      await api.post('/auth/change-credentials/', c)
      toast('Нэвтрэх мэдээлэл шинэчлэгдлээ')
      const { data } = await api.get('/auth/me/'); setUser(data); setC({ ...c, old_password: '', new_password: '' })
    } catch (e2) { setCerr(errText(e2)) }
  }

  return (
    <div className="page">
      <PageHead title="Профайл" sub={`${ROLE_MN[user.role]} · код ${user.code}`}><button className="btn ghost" onClick={() => { logout(); nav('/login') }}>Гарах</button></PageHead>
      {user.must_change_password && <div className="err">Та нэг удаагийн нууц үгээр нэвтэрсэн байна. Доорх хэсгээс нэвтрэх нэр, нууц үгээ солино уу.</div>}
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <Card title="Хувийн мэдээлэл">
          <div className="row" style={{ marginBottom: 14 }}>
            <Avatar user={user} large />
            <div><input type="file" accept="image/*" onChange={(e) => setFile(e.target.files[0])} /><div className="small mut">Зураг оруулах</div></div>
          </div>
          {err && <div className="err">{err}</div>}
          <form onSubmit={save}>
            <div className="fgrid">
              <Field label="Овог"><input className="inp" value={f.last_name} onChange={set('last_name')} /></Field>
              <Field label="Нэр"><input className="inp" value={f.first_name} onChange={set('first_name')} /></Field>
              <Field label="Утас"><input className="inp" value={f.phone} onChange={set('phone')} /></Field>
              <Field label="Төрсөн өдөр"><input className="inp" type="date" value={f.birth_date} onChange={set('birth_date')} /></Field>
              <Field label="Хүйс"><select className="inp" value={f.gender} onChange={set('gender')}><option value="">-</option><option value="male">Эр</option><option value="female">Эм</option></select></Field>
              <Field label="Имэйл"><input className="inp" value={user.email} disabled /></Field>
            </div>
            {(user.role === 'member' || user.role === 'student') && <Field label="Зорилго"><input className="inp" value={f.goal} onChange={set('goal')} /></Field>}
            <Field label="Миний тухай"><textarea className="inp" value={f.bio} onChange={set('bio')} /></Field>
            <div className="row spread"><span className="small mut">Гишүүнчлэлийн код <b>{user.code}</b> өөрчлөгдөхгүй</span><button className="btn">Хадгалах</button></div>
          </form>
        </Card>
        <div className="stack">
          {user.assigned_name && (
            <Card title={user.role === 'member' ? 'Миний дасгажуулагч' : 'Миний багш'}>
              <b>{user.assigned_name}</b><div className="mut">{user.assigned_phone}</div>
            </Card>
          )}
          <Card title="Нэвтрэх мэдээлэл">
            {cerr && <div className="err">{cerr}</div>}
            <form onSubmit={changeCred}>
              <Field label="Нэвтрэх нэр"><input className="inp" value={c.username} onChange={(e) => setC({ ...c, username: e.target.value })} /></Field>
              <Field label="Одоогийн нууц үг"><input className="inp" type="password" value={c.old_password} onChange={(e) => setC({ ...c, old_password: e.target.value })} required /></Field>
              <Field label="Шинэ нууц үг"><input className="inp" type="password" minLength={6} value={c.new_password} onChange={(e) => setC({ ...c, new_password: e.target.value })} /></Field>
              <button className="btn dark">Шинэчлэх</button>
            </form>
          </Card>
          <Card title="Фитнессийн мэдээлэл">
            <div className="stack small">
              <div className="row"><Phone size={15} /> {brand.phone}</div>
              <div className="row"><MapPin size={15} /> {brand.address}</div>
              <div className="mut">Ажлын цаг: {brand.open_hours}</div>
              <div className="row">{brand.facebook && <a href={brand.facebook}><Facebook size={18} /></a>}{brand.instagram && <a href={brand.instagram}><Instagram size={18} /></a>}</div>
            </div>
          </Card>
        </div>
      </div>
      {user.role === 'member' && (
        <Card title="Ирцийн дэлгэрэнгүй" className="">
          <Table rows={att || []} cols={[{ h: 'Огноо', r: (r) => fdt(r.check_in) }, { h: 'Гарсан', r: (r) => ftime(r.check_out) }, { h: 'Локер', r: (r) => r.locker_number ?? '-' }]} />
        </Card>
      )}
    </div>
  )
}
