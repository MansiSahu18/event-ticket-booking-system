import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { apiClient, TOKEN_STORAGE_KEY } from '../services/api.js'
import type { PublicUser } from '../types/index.js'

interface AuthContextValue {
  user: PublicUser | null
  loading: boolean
  isAdmin: boolean
  login: (email: string, password: string) => Promise<PublicUser>
  register: (name: string, email: string, password: string) => Promise<PublicUser>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null)
  const [loading, setLoading] = useState<boolean>(true)

  useEffect(() => {
    const token = window.localStorage.getItem(TOKEN_STORAGE_KEY)
    if (!token) {
      setLoading(false)
      return
    }

    apiClient
      .getMe()
      .then((res) => setUser(res.user))
      .catch(() => {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY)
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiClient.login({ email, password })
    window.localStorage.setItem(TOKEN_STORAGE_KEY, res.token)
    setUser(res.user)
    return res.user
  }, [])

  const register = useCallback(async (name: string, email: string, password: string) => {
    const res = await apiClient.register({ name, email, password })
    window.localStorage.setItem(TOKEN_STORAGE_KEY, res.token)
    setUser(res.user)
    return res.user
  }, [])

  const logout = useCallback(() => {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY)
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin: user?.role === 'ADMIN',
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
