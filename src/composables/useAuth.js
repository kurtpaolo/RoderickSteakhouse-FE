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

function readStoredToken() {
  try {
    return localStorage.getItem('auth_token') || null
  } catch {
    return null
  }
}

const authToken = ref(readStoredToken())
const currentSession = ref(authToken.value ? readStoredUser() : null)
const isSigningOut = ref(false)
let logoutPromise = null
let mePromise = null
let lastFetchedAt = 0

// Keep this tab's reactive session in sync whenever another tab signs in, switches accounts, or signs out
function syncSessionFromStorage() {
  const prevToken = authToken.value
  const prevUserId = currentSession.value?.user?.id ?? null
  const prevRole = currentSession.value?.user?.role ?? 'guest'

  const nextToken = readStoredToken()
  const nextSession = nextToken ? readStoredUser() : null
  const nextUserId = nextSession?.user?.id ?? null
  const nextRole = nextSession?.user?.role ?? 'guest'
  const changed = prevToken !== nextToken || prevUserId !== nextUserId || prevRole !== nextRole

  authToken.value = nextToken
  currentSession.value = nextSession

  if (!nextToken) {
    lastFetchedAt = 0
    mePromise = null
  } else if (prevToken !== nextToken) {
    lastFetchedAt = nextSession ? Date.now() : 0
    mePromise = null
  }

  if (changed && typeof window !== 'undefined') {
    if (!nextToken || prevUserId !== nextUserId || prevRole !== nextRole) {
      window.dispatchEvent(new Event('roderick-session-cleared'))
    }
    window.dispatchEvent(new CustomEvent('roderick-session-changed', {
      detail: {
        authenticated: Boolean(nextToken && nextSession),
        hasToken: Boolean(nextToken),
        userId: nextUserId,
        role: nextRole,
      },
    }))
  }

  return { token: nextToken, session: nextSession, changed }
}

function saveSession(data) {
  const nextToken = data?.token || readStoredToken()
  authToken.value = nextToken
  currentSession.value = data
  lastFetchedAt = Date.now()
  if (nextToken) {
    localStorage.setItem('auth_token', nextToken)
  }
  localStorage.setItem('roderick_user', JSON.stringify(data))
}

function clearSession() {
  authToken.value = null
  currentSession.value = null
  lastFetchedAt = 0
  mePromise = null
  localStorage.removeItem('auth_token')
  localStorage.removeItem('roderick_user')
  localStorage.removeItem('roderick_admin_cache_v2')
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('roderick-session-cleared'))
    window.dispatchEvent(new CustomEvent('roderick-session-changed', {
      detail: { authenticated: false, hasToken: false, userId: null, role: 'guest' },
    }))
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('roderick-auth-expired', clearSession)
  window.addEventListener('storage', (event) => {
    if (event.key === null || event.key === 'auth_token' || event.key === 'roderick_user') {
      syncSessionFromStorage()
    }
  })
  window.addEventListener('focus', syncSessionFromStorage)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncSessionFromStorage()
  })
}

export function useAuth() {
  const isAuthenticated = computed(() => Boolean(currentSession.value && authToken.value))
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
  const login = async (email, password, options = {}) => {
    const body = options?.portal ? { email, password, portal: options.portal } : { email, password }
    const response = await api.post('/auth/login', body)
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
    const token = readStoredToken()
    if (!token) {
      if (currentSession.value || authToken.value) clearSession()
      return null
    }
    authToken.value = token

    if (!force && currentSession.value && Date.now() - lastFetchedAt < 10000) {
      return currentSession.value
    }
    if (mePromise && !force) return mePromise

    mePromise = api.get('/auth/me')
      .then((response) => {
        if (readStoredToken() !== token) return currentSession.value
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
        if (readStoredToken() !== token) return currentSession.value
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
      if (readStoredToken()) {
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
    authToken,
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
    syncSessionFromStorage,
    isSigningOut,
  }
}
