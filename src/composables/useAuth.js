// Manages live authentication state backed by Laravel Sanctum & Supabase PostgreSQL
import { ref, computed } from 'vue'
import api from './useApi'

function readStoredUser() {
  try {
    const raw = localStorage.getItem('roderick_user')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

const currentSession = ref(readStoredUser())
const isSigningOut = ref(false)
let logoutPromise = null
let mePromise = null
let lastFetchedAt = 0

function saveSession(data) {
  currentSession.value = data
  lastFetchedAt = Date.now()
  localStorage.setItem('roderick_user', JSON.stringify(data))
  if (data?.token) {
    localStorage.setItem('auth_token', data.token)
  }
}

function clearSession() {
  currentSession.value = null
  lastFetchedAt = 0
  localStorage.removeItem('roderick_user')
  localStorage.removeItem('auth_token')
  localStorage.removeItem('roderick_admin_cache_v2')
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('roderick-session-cleared'))
}

if (typeof window !== 'undefined') window.addEventListener('roderick-auth-expired', clearSession)

export function useAuth() {
  const isAuthenticated = computed(() => !!currentSession.value && !!localStorage.getItem('auth_token'))
  const user = computed(() => currentSession.value?.user || null)
  const profile = computed(() => currentSession.value?.profile || null)
  const role = computed(() => currentSession.value?.user?.role || 'guest')
  const isStaffOrAdmin = computed(() => role.value === 'admin' || role.value === 'staff')

  const displayName = computed(() => {
    if (profile.value?.first_name) {
      return `${profile.value.first_name} ${profile.value.last_name}`.trim()
    }
    return user.value?.email || 'Guest'
  })

  // Sign in against Supabase users table via Laravel API
  const login = async (email, password) => {
    const response = await api.post('/auth/login', { email, password })
    const payload = response.data.data
    saveSession(payload)
    return payload
  }

  // Register a new customer account in Supabase users + customers tables
  const register = async (form) => {
    const response = await api.post('/auth/register', form)
    const payload = response.data.data
    saveSession(payload)
    return payload
  }

  // Refresh the active user profile from the server once (deduped across mounts & guards)
  const fetchMe = async (force = false) => {
    const token = localStorage.getItem('auth_token')
    if (!token) return null

    if (!force && currentSession.value && Date.now() - lastFetchedAt < 10000) {
      return currentSession.value
    }
    if (mePromise && !force) return mePromise

    mePromise = api.get('/auth/me')
      .then((response) => {
        if (localStorage.getItem('auth_token') !== token) return currentSession.value
        const updated = {
          ...currentSession.value,
          ...response.data.data,
          token,
        }
        saveSession(updated)
        lastFetchedAt = Date.now()
        return updated
      })
      .catch((err) => {
        if (localStorage.getItem('auth_token') !== token) return currentSession.value
        if (err?.response?.status !== 401 && err?.response?.status !== 403) return currentSession.value
        clearSession()
        return null
      })
      .finally(() => {
        mePromise = null
      })

    return mePromise
  }

  // Revoke the Sanctum Bearer token on the server and clear local state
  const logout = () => {
    if (logoutPromise) return logoutPromise
    isSigningOut.value = true
    logoutPromise = performLogout().finally(() => {
      isSigningOut.value = false
      logoutPromise = null
    })
    return logoutPromise
  }

  const performLogout = async () => {
    try {
      if (localStorage.getItem('auth_token')) {
        await api.post('/auth/logout')
      }
    } catch {
      // Ignore network/401 errors on logout and always clear local state
    } finally {
      clearSession()
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('roderick-signed-out'))
    }
  }

  return {
    currentSession,
    user,
    profile,
    role,
    displayName,
    isAuthenticated,
    isStaffOrAdmin,
    login,
    register,
    fetchMe,
    logout,
    isSigningOut,
  }
}
