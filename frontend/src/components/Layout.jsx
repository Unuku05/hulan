import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bell, LogOut, Menu } from 'lucide-react'
import { useAuth } from '../auth'
import api from '../api'
import { BOTTOM, NAV } from '../nav'
import { ROLE_MN, fdt } from '../util'
import { Modal, Toaster } from './ui'

function Bell_() {
  const [list, setList] = useState([])
  const [open, setOpen] = useState(false)
  const load = () => api.get('/notifications/').then((r) => setList(r.data)).catch(() => {})
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t) }, [])
  const unread = list.filter((n) => !n.is_read).length
  const readAll = () => api.post('/notifications/read_all/').then(load)
  return (
    <div style={{ position: 'relative' }}>
      <button className="iconbtn" onClick={() => setOpen(!open)} aria-label="Мэдэгдэл">
        <Bell size={18} />{unread > 0 && <span className="dot">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="dd">
          <div className="row spread" style={{ padding: '6px 10px' }}>
            <b>Мэдэгдэл</b>{unread > 0 && <button className="btn ghost sm" onClick={readAll}>Бүгдийг уншсан</button>}
          </div>
          {list.length === 0 && <div className="empty">Мэдэгдэл алга</div>}
          {list.slice(0, 20).map((n) => (
            <div key={n.id} className={'n' + (n.is_read ? '' : ' unread')} onClick={() => api.post(`/notifications/${n.id}/read/`).then(load)}>
              <b>{n.title}</b>
              {n.body && <div className="small mut">{n.body}</div>}
              <div className="small mut">{fdt(n.created_at)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Layout() {
  const { user, brand, logout } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const [menu, setMenu] = useState(false)
  const items = NAV[user.role] || []
  useEffect(() => setMenu(false), [loc.pathname])
  useEffect(() => { if (user.must_change_password && loc.pathname !== '/profile') nav('/profile') }, [user, loc.pathname, nav])
  const out = () => { logout(); nav('/login') }

  return (
    <div className="app">
      <aside className="side">
        <div className="brand"><img src="/logo.svg" alt="" /><div><b>{brand.gym_name}</b><small>{brand.slogan}</small></div></div>
        <nav>
          {items.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => 'nav-i' + (isActive ? ' active' : '')}><Icon size={19} />{label}</NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <div>{brand.phone}</div><div>{brand.open_hours}</div>
          <button className="btn ghost sm block" style={{ marginTop: 10 }} onClick={out}><LogOut size={15} /> Гарах</button>
        </div>
      </aside>
      <div className="main">
        <header className="top">
          <img src="/logo.svg" alt="" style={{ width: 32, height: 32, borderRadius: 9 }} />
          <div className="grow"><b>{user.full_name}</b><div className="who">{ROLE_MN[user.role]} · {user.code}</div></div>
          <Bell_ />
          <button className="iconbtn" onClick={out} aria-label="Гарах"><LogOut size={18} /></button>
        </header>
        <Outlet />
      </div>
      <div className="bottom">
        {items.slice(0, BOTTOM).map(([to, label, Icon]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}><Icon size={21} />{label.split(' ')[0]}</NavLink>
        ))}
        <button onClick={() => setMenu(true)}><Menu size={21} />Цэс</button>
      </div>
      {menu && (
        <Modal title="Цэс" onClose={() => setMenu(false)}>
          <div className="grid g2">
            {items.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === '/'} className="btn ghost"><Icon size={18} />{label}</NavLink>)}
          </div>
          <div className="small mut" style={{ marginTop: 14 }}>{brand.gym_name} · {brand.phone}</div>
        </Modal>
      )}
      <Toaster />
    </div>
  )
}
