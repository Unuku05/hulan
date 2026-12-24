export const iso = (d) => {
  const x = new Date(d)
  const m = String(x.getMonth() + 1).padStart(2, '0')
  const dd = String(x.getDate()).padStart(2, '0')
  return `${x.getFullYear()}-${m}-${dd}`
}
export const today = () => iso(new Date())
export const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d) }
export const addMonths = (s, n) => {
  const d = new Date(s + 'T00:00:00'); const day = d.getDate()
  d.setMonth(d.getMonth() + n)
  if (d.getDate() !== day) d.setDate(0)
  return iso(d)
}
export const money = (n) => new Intl.NumberFormat('mn-MN').format(Math.round(Number(n) || 0)) + '₮'
export const fdt = (s) => (s ? new Date(s).toLocaleString('mn-MN', { dateStyle: 'short', timeStyle: 'short' }) : '-')
export const ftime = (s) => (s ? new Date(s).toLocaleTimeString('mn-MN', { hour: '2-digit', minute: '2-digit' }) : '-')
export const initials = (u) => ((u?.last_name?.[0] || '') + (u?.first_name?.[0] || '') || u?.email?.[0] || '?').toUpperCase()
export const ROLE_MN = { admin: 'Админ', member: 'Гишүүн', trainer: 'Дасгажуулагч', reception: 'Ресепшион', teacher: 'Багш', student: 'Сурагч' }
export const MEAL_MN = { breakfast: 'Өглөө', lunch: 'Өдөр', dinner: 'Орой', snack: 'Завсар' }
export const DOW = ['Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя', 'Ня']
export const MONTHS = ['1-р сар', '2-р сар', '3-р сар', '4-р сар', '5-р сар', '6-р сар', '7-р сар', '8-р сар', '9-р сар', '10-р сар', '11-р сар', '12-р сар']
export const mondayOf = (s) => { const d = new Date(s + 'T00:00:00'); const k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return iso(d) }
