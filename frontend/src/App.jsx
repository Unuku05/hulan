import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { useAuth } from './auth'
import Layout from './components/Layout'
import { Spinner } from './components/ui'
import Login from './pages/Login'
import Home from './pages/Home'
import Profile from './pages/Profile'
import Pay from './pages/Pay'
import Shop from './pages/Shop'
import Progress from './pages/Progress'
import { MyMeals, MyWorkouts, MyWorkoutsToday } from './pages/Schedule'
import { AttendancePage, BillingPage, CheckInPage, LockersPage, PayRequestsPage } from './pages/Reception'
import { UsersPage } from './pages/Users'
import { PlannerPage, TrainerCalendar } from './pages/Trainer'
import { CertificatesPage, ExamsPage, LessonsSchedule, LessonsToday, StudentsPay } from './pages/School'
import { AuditPage, NotificationsPage, OrdersPage, PricesPage, ProductsPage, ReportsPage, SettingsPage } from './pages/Admin'
import { ROLE_MN } from './util'

const RoleList = () => {
  const { role } = useParams()
  return <UsersPage key={role} fixedRole={role} title={ROLE_MN[role] ? ROLE_MN[role] + ' — жагсаалт' : 'Хэрэглэгчид'} />
}

// Дүр бүрийн зөвшөөрөгдсөн замууд (backend мөн эрхийг шалгадаг)
const ROUTES = {
  member: [['workout-today', <MyWorkoutsToday />], ['workouts', <MyWorkouts />], ['meals', <MyMeals />], ['progress', <Progress />], ['pay', <Pay />], ['shop', <Shop />]],
  student: [['lessons-today', <LessonsToday />], ['lessons', <LessonsSchedule />], ['progress', <Progress />], ['exams', <ExamsPage />], ['pay', <Pay />], ['certificates', <CertificatesPage />]],
  reception: [['attendance', <AttendancePage />], ['checkin', <CheckInPage />], ['lockers', <LockersPage />], ['pay-requests', <PayRequestsPage />], ['members', <UsersPage fixedRole="member" title="Гишүүд" />], ['students', <UsersPage fixedRole="student" title="Сурагчид" />], ['billing', <BillingPage />], ['shop-orders', <OrdersPage />]],
  trainer: [['members', <UsersPage fixedRole="member" title="Миний гишүүд" />], ['planner', <PlannerPage />], ['calendar', <TrainerCalendar />]],
  teacher: [['lessons-today', <LessonsToday />], ['lessons', <LessonsSchedule />], ['exams', <ExamsPage />], ['students-pay', <StudentsPay />], ['certificates', <CertificatesPage />], ['students', <UsersPage fixedRole="student" title="Сурагчид" />]],
  admin: [['users', <UsersPage />], ['r/:role', <RoleList />], ['attendance', <AttendancePage />], ['lockers', <LockersPage />], ['billing', <BillingPage />], ['products', <ProductsPage />], ['shop-orders', <OrdersPage />], ['prices', <PricesPage />], ['reports', <ReportsPage />], ['settings', <SettingsPage />], ['audit', <AuditPage />]],
}

export default function App() {
  const { user, ready } = useAuth()
  if (!ready) return <Spinner />
  if (!user) return <Routes><Route path="/login" element={<Login />} /><Route path="*" element={<Navigate to="/login" replace />} /></Routes>
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="profile" element={<Profile />} />
        <Route path="notifications" element={<NotificationsPage />} />
        {(ROUTES[user.role] || []).map(([p, el]) => <Route key={p} path={p} element={el} />)}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
      <Route path="/login" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
