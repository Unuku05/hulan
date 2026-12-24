import axios from 'axios'

// Android (Capacitor) дээр бүрэн хаяг хэрэгтэй: VITE_API_URL=https://your-domain.mn
export const API_ROOT = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
export const mediaUrl = (p) => (!p ? null : p.startsWith('http') ? p : API_ROOT + p)

const api = axios.create({ baseURL: API_ROOT + '/api' })

export const tokens = {
  get access() { return localStorage.getItem('access') },
  get refresh() { return localStorage.getItem('refresh') },
  set({ access, refresh }) {
    if (access) localStorage.setItem('access', access)
    if (refresh) localStorage.setItem('refresh', refresh)
  },
  clear() { localStorage.removeItem('access'); localStorage.removeItem('refresh') },
}

api.interceptors.request.use((cfg) => {
  if (tokens.access) cfg.headers.Authorization = 'Bearer ' + tokens.access
  return cfg
})

let refreshing = null
api.interceptors.response.use(
  (r) => r,
  async (err) => {
    const orig = err.config
    if (err.response?.status === 401 && tokens.refresh && !orig._retry && !orig.url.includes('/auth/')) {
      orig._retry = true
      refreshing = refreshing || axios.post(API_ROOT + '/api/auth/refresh/', { refresh: tokens.refresh }).finally(() => (refreshing = null))
      try {
        const { data } = await refreshing
        tokens.set(data)
        orig.headers.Authorization = 'Bearer ' + data.access
        return api(orig)
      } catch {
        tokens.clear()
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  },
)

export function errText(e) {
  const d = e?.response?.data
  if (!d) return 'Сервертэй холбогдож чадсангүй'
  if (typeof d === 'string') return 'Алдаа гарлаа'
  if (d.detail) return Array.isArray(d.detail) ? d.detail.join(' ') : String(d.detail)
  const first = Object.entries(d)[0]
  if (!first) return 'Алдаа гарлаа'
  const [k, v] = first
  const msg = Array.isArray(v) ? v[0] : typeof v === 'object' ? JSON.stringify(v) : v
  return k === 'non_field_errors' ? msg : `${k}: ${msg}`
}

export default api
