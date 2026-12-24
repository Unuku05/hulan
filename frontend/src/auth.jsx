import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api, { tokens } from './api'
import { BRAND } from './brand'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [brand, setBrand] = useState(BRAND)
  const [ready, setReady] = useState(false)

  const loadBrand = useCallback(() => api.get('/settings/').then((r) => setBrand((b) => ({ ...b, ...r.data }))).catch(() => {}), [])

  useEffect(() => {
    loadBrand()
    if (!tokens.access) return setReady(true)
    api.get('/auth/me/').then((r) => setUser(r.data)).catch(() => tokens.clear()).finally(() => setReady(true))
  }, [loadBrand])

  const login = async (username, password) => {
    const { data } = await api.post('/auth/login/', { username, password })
    tokens.set(data)
    setUser(data.user)
    return data.user
  }
  const logout = () => { tokens.clear(); setUser(null) }
  const refreshUser = () => api.get('/auth/me/').then((r) => setUser(r.data))

  return <Ctx.Provider value={{ user, setUser, brand, loadBrand, ready, login, logout, refreshUser }}>{children}</Ctx.Provider>
}
