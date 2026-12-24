import { Link, useNavigate } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Award, BookOpen, CalendarCheck, CheckCircle2, ClipboardCheck, CreditCard, Dumbbell, FileText, Flame, GraduationCap, KeyRound, Package, Users, Wallet } from 'lucide-react'
import api from '../api'
import { useAuth } from '../auth'
import { Badge, Card, Check, Empty, PageHead, Progress, Spinner, Stat, useFetch } from '../components/ui'
import { MEAL_MN, fdt, ftime, money } from '../util'

function MemberHome({ d, reload }) {
  const nav = useNavigate()
  const low = d.days_left !== null && d.days_left <= 1
  const toggle = async (w) => { await api.patch(`/workouts/${w.id}/`, { done: !w.done }); reload() }
  const toggleMeal = async (m) => { await api.patch(`/meals/${m.id}/`, { done: !m.done }); reload() }
  return (
    <div className="stack">
      <div className="card hero" style={{ cursor: 'pointer' }} onClick={() => nav('/pay')}>
        <div className="row spread">
          <div>
            <div className="mut">Үлдсэн хоног</div>
            <div className="big">{d.days_left === null ? '—' : Math.max(d.days_left, 0)}</div>
            <div className="mut small">{d.end_date ? `Дуусах: ${d.end_date}` : 'Гишүүнчлэл байхгүй'} · дарж төлбөр төлөх</div>
          </div>
          {low && <Badge tone="red">Хугацаа дуусч байна</Badge>}
        </div>
      </div>
      <div className="grid g3">
        <Stat icon={CalendarCheck} tone="dark" value={d.checked_in ? ftime(d.checked_in) : 'Ирээгүй'} label="Ирсэн цаг" />
        <Stat icon={KeyRound} tone="red" value={d.locker ?? '-'} label="Локер дугаар" />
        <Stat icon={Flame} value={d.visits_30d} label="Сүүлийн 30 хоногийн ирц" />
      </div>
      <div className="grid g2">
        <Card title="Өнөөдрийн дасгал" action={<Link to="/workouts" className="small">Хуваарь →</Link>}>
          {d.today_workouts.length === 0 ? <Empty>Өнөөдөр дасгал оноогоогүй байна</Empty> : d.today_workouts.map((w) => (
            <div className="li" key={w.id}><Check on={w.done} onClick={() => toggle(w)} /><div className="grow"><b>{w.title}</b></div></div>
          ))}
          <div className="small mut" style={{ marginTop: 8 }}>7 хоногийн гүйцэтгэл: {d.week_done}/{d.week_total}</div>
          <Progress value={d.week_done} max={d.week_total} />
        </Card>
        <Card title="Өнөөдрийн хоол" action={<Link to="/meals" className="small">Хуваарь →</Link>}>
          {d.today_meals.length === 0 ? <Empty>Хоолны төлөвлөгөө алга</Empty> : d.today_meals.map((m) => (
            <div className="li" key={m.id}><Check on={m.done} onClick={() => toggleMeal(m)} /><div className="grow"><b>{MEAL_MN[m.meal_type]}</b><span className="small mut">{m.description}</span></div>{m.calories > 0 && <Badge tone="gray">{m.calories} ккал</Badge>}</div>
          ))}
        </Card>
      </div>
      {d.trainer && <Card><span className="mut">Таны дасгажуулагч: </span><b>{d.trainer}</b></Card>}
    </div>
  )
}

function StudentHome({ d }) {
  return (
    <div className="stack">
      <div className="card hero">
        <div className="mut">Хичээлийн явц</div>
        <div className="big">{d.lessons_done}/{d.lessons_total}</div>
        <div style={{ marginTop: 10 }}><Progress value={d.lessons_done} max={d.lessons_total} /></div>
        {d.teacher && <div className="small mut" style={{ marginTop: 8 }}>Багш: {d.teacher}</div>}
      </div>
      <div className="grid g3">
        <Stat icon={BookOpen} value={d.today_lessons.length} label="Өнөөдрийн хичээл" />
        <Stat icon={CheckCircle2} tone="ok" value={d.exams_passed} label="Тэнцсэн шалгалт" />
        <Stat icon={Award} tone="red" value={d.certificates} label="Сертификат" />
      </div>
      <div className="grid g2">
        <Card title="Өнөөдрийн хичээл" action={<Link to="/lessons-today" className="small">Дэлгэрэнгүй →</Link>}>
          {d.today_lessons.length === 0 ? <Empty>Өнөөдөр хичээл байхгүй</Empty> : d.today_lessons.map((l) => (
            <div className="li" key={l.id}><div className="grow"><b>{l.title}</b><span className="small mut">{l.kind === 'video' ? 'Видео' : 'Практик'} {l.time || ''}</span></div>{l.done && <Badge tone="ok">Дууссан</Badge>}</div>
          ))}
        </Card>
        <Card title="Дараагийн шалгалт">{d.next_exam ? <><b>{d.next_exam.title}</b><div className="mut">{d.next_exam.date}</div></> : <Empty>Товлосон шалгалт алга</Empty>}</Card>
      </div>
    </div>
  )
}

function ReceptionHome({ d }) {
  const L = d.lockers || {}
  return (
    <div className="stack">
      <div className="grid g4">
        <Stat icon={CalendarCheck} value={d.today_attendance} label="Өнөөдрийн ирц" />
        <Stat icon={Users} tone="dark" value={d.inside_now} label="Одоо дотор байгаа" />
        <Stat icon={CreditCard} tone="red" value={d.pending_payments} label="Төлбөрийн хүсэлт" />
        <Stat icon={KeyRound} tone="ok" value={`${L.free || 0} сул`} label={`${L.occupied || 0} эзэнтэй · ${L.repair || 0} засвартай`} />
      </div>
      <div className="grid g3">
        <Card title="Хугацаа дуусч буй"><div className="big" style={{ fontSize: 30, fontWeight: 800, color: 'var(--red)' }}>{d.expiring}</div><Link to="/attendance" className="small">Ирц харах →</Link></Card>
        <Card title="Хугацаа дууссан гишүүд"><div style={{ fontSize: 30, fontWeight: 800 }}>{d.expired}</div><Link to="/billing" className="small">Төлбөр авах →</Link></Card>
        <Card title="Нийт гишүүд / шинэ захиалга"><div style={{ fontSize: 30, fontWeight: 800 }}>{d.members} <span className="mut" style={{ fontSize: 16 }}>/ {d.new_orders}</span></div><Link to="/members" className="small">Гишүүд →</Link></Card>
      </div>
      <div className="row"><Link className="btn" to="/checkin">Ирц бүртгэх</Link><Link className="btn red" to="/pay-requests">Төлбөрийн хүсэлт</Link><Link className="btn dark" to="/lockers">Локер</Link></div>
    </div>
  )
}

function TrainerHome({ d }) {
  return (
    <div className="stack">
      <div className="grid g4">
        <Stat icon={Users} value={d.members} label="Хариуцсан гишүүд" />
        <Stat icon={CalendarCheck} tone="dark" value={d.today_attendance} label="Өнөөдөр ирсэн" />
        <Stat icon={Dumbbell} tone="ok" value={`${d.today_done}/${d.today_workouts}`} label="Өнөөдрийн дасгал" />
        <Stat icon={FileText} tone="red" value={d.no_plan} label="Төлөвлөгөөгүй гишүүн" />
      </div>
      <Card title="Миний гишүүд" action={<Link to="/members" className="small">Бүгд →</Link>}>
        {d.members_list.length === 0 ? <Empty>Гишүүн оноогдоогүй байна</Empty> : d.members_list.map((m) => (
          <Link key={m.id} to="/members" className="li" style={{ color: 'inherit' }}><div className="grow"><b>{m.last_name} {m.first_name}</b><span className="small mut">{m.code}</span></div></Link>
        ))}
      </Card>
    </div>
  )
}

function TeacherHome({ d }) {
  return (
    <div className="grid g4">
      <Stat icon={GraduationCap} value={d.students} label="Сурагчид" />
      <Stat icon={BookOpen} tone="dark" value={d.today_lessons} label="Өнөөдрийн хичээл" />
      <Stat icon={FileText} value={d.upcoming_exams} label="Товлосон шалгалт" />
      <Stat icon={Award} tone="red" value={d.certificates} label="Олгосон сертификат" />
      <Stat icon={Wallet} tone="ok" value={d.unpaid} label="Төлбөр хүлээгдэж буй" />
    </div>
  )
}

function AdminHome({ d }) {
  const [rep] = useFetch(() => api.get('/reports/?days=14').then((r) => r.data))
  return (
    <div className="stack">
      <div className="grid g4">
        <Stat icon={Users} value={d.users} label="Нийт хэрэглэгч" />
        <Stat icon={Dumbbell} tone="dark" value={d.members} label="Гишүүд" />
        <Stat icon={GraduationCap} value={d.students} label="Сурагчид" />
        <Stat icon={ClipboardCheck} tone="red" value={d.today_attendance} label="Өнөөдрийн ирц" />
        <Stat icon={Wallet} tone="ok" value={money(d.revenue_30d)} label="30 хоногийн орлого" />
        <Stat icon={Package} value={money(d.shop_30d)} label="Дэлгүүр (30 хоног)" />
        <Stat icon={Users} tone="dark" value={d.staff} label="Ажилтнууд" />
        <Stat icon={Package} tone="red" value={d.low_stock} label="Дууссан/дуусах бараа" />
      </div>
      <div className="grid g2">
        <Card title="Ирц (14 хоног)">
          <div style={{ height: 220 }}>{rep ? <ResponsiveContainer><AreaChart data={rep.series}><CartesianGrid strokeDasharray="3 3" stroke="#e3e8f2" /><XAxis dataKey="date" tickFormatter={(x) => x.slice(5)} fontSize={11} /><YAxis allowDecimals={false} fontSize={11} width={28} /><Tooltip /><Area dataKey="attendance" name="Ирц" stroke="#1d4ed8" fill="#dbe6ff" strokeWidth={2} /></AreaChart></ResponsiveContainer> : <Spinner />}</div>
        </Card>
        <Card title="Орлого (14 хоног)">
          <div style={{ height: 220 }}>{rep ? <ResponsiveContainer><BarChart data={rep.series}><CartesianGrid strokeDasharray="3 3" stroke="#e3e8f2" /><XAxis dataKey="date" tickFormatter={(x) => x.slice(5)} fontSize={11} /><YAxis fontSize={11} width={42} /><Tooltip formatter={(v) => money(v)} /><Bar dataKey="revenue" name="Гишүүнчлэл" fill="#1d4ed8" radius={[4, 4, 0, 0]} /><Bar dataKey="shop" name="Дэлгүүр" fill="#e11d48" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer> : <Spinner />}</div>
        </Card>
      </div>
    </div>
  )
}

export default function Home() {
  const { user } = useAuth()
  const [d, loading, reload] = useFetch(() => api.get('/dashboard/').then((r) => r.data))
  const sub = { member: 'Өнөөдрийн товч мэдээлэл', student: 'Таны сургалтын товч мэдээлэл', reception: 'Өнөөдрийн ирц, локер, төлбөр', trainer: 'Хариуцсан гишүүдийн тойм', teacher: 'Сурагч, хичээлийн тойм', admin: 'Ерөнхий тойм' }[user.role]
  return (
    <div className="page">
      <PageHead title={`Сайн байна уу, ${user.first_name || user.full_name}`} sub={sub} />
      {loading || !d ? <Spinner /> : (
        { member: <MemberHome d={d} reload={reload} />, student: <StudentHome d={d} />, reception: <ReceptionHome d={d} />, trainer: <TrainerHome d={d} />, teacher: <TeacherHome d={d} />, admin: <AdminHome d={d} /> }[user.role]
      )}
    </div>
  )
}
