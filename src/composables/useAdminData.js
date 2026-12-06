// Shared operational data stays in memory and refreshes from the role-scoped API.
import { ref, computed } from 'vue'
import api from './useApi'

const ADMIN_CACHE_KEY = 'roderick_admin_cache_v2'
const ADMIN_BROADCAST_CHANNEL = 'roderick_admin_sync_v1'
const AUTO_SYNC_INTERVAL_MS = 12000

// Sensitive operational records are kept in memory only.
function readCachedAdminData() { return null }
function writeCachedAdminData() {}
function overviewEndpoint() {
  try { return JSON.parse(localStorage.getItem('roderick_user'))?.user?.role === 'admin' ? '/admin/overview' : '/admin/operations' }
  catch { return '/admin/operations' }
}

const initialAdminCache = readCachedAdminData()
const reservations = ref(initialAdminCache?.reservations || [])
const tables = ref(initialAdminCache?.tables || [])
const categories = ref(initialAdminCache?.categories || [])
const menuItems = ref(initialAdminCache?.menu_items || [])
const inventory = ref(initialAdminCache?.inventory || [])
const verifiedRevenue = ref(0)
const serviceDate = ref(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()))
const syncVersion = ref(initialAdminCache?.version || '')
const hasWarmCache = ref(Boolean(initialAdminCache))

const isLoading = ref(false)
const isRefreshing = ref(false)
const isLoaded = ref(false)
const loadError = ref('')

let overviewPromise = null
let backgroundSyncPromise = null
let syncChannel = null
let activeAutoSyncSubscribers = 0
let pollTimerId = null
let focusHandler = null
let visibilityHandler = null
let storageHandler = null
let authErrorCallback = null
let dataGeneration = 0

function applyPayload(data, version = '') {
  if (!data || typeof data !== 'object') return
  reservations.value = data.reservations || []
  tables.value = data.tables || []
  categories.value = data.categories || []
  menuItems.value = data.menu_items || []
  inventory.value = data.inventory || []
  verifiedRevenue.value = Number(data.stats?.verified_revenue || 0)
  if (version) {
    syncVersion.value = String(version)
  }
  hasWarmCache.value = true
  isLoaded.value = true
}

function ensureBroadcastChannel() {
  if (syncChannel || typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return syncChannel
  }
  try {
    syncChannel = new BroadcastChannel(ADMIN_BROADCAST_CHANNEL)
    syncChannel.onmessage = (event) => {
      if (event?.data?.type === 'admin-updated') {
        const cached = readCachedAdminData()
        if (cached) {
          applyPayload(cached, cached.version || '')
        }
      }
    }
  } catch {
    syncChannel = null
  }
  return syncChannel
}

function broadcastUpdate() {
  const ch = ensureBroadcastChannel()
  if (ch) {
    try {
      ch.postMessage({ type: 'admin-updated', version: syncVersion.value, at: Date.now() })
    } catch {
      // Ignore closed channel errors
    }
  }
}

export function useAdminData() {
  const syncAdminCache = (notifyOtherTabs = true) => {
    writeCachedAdminData({
      version: syncVersion.value,
      reservations: reservations.value,
      tables: tables.value,
      categories: categories.value,
      menu_items: menuItems.value,
      inventory: inventory.value,
    })
    if (notifyOtherTabs) {
      broadcastUpdate()
    }
  }

  const tablesForReservation = (res, overrideDate = null, overrideSlot = null) => {
    if (!res) return []
    const targetDate = overrideDate || res.reservation_date
    const targetSlot = overrideSlot || res.time_slot
    return tables.value.filter(t => {
      if (t.dining_area_id !== res.dining_area_id || t.status === 'maintenance') return false
      if (t.min_capacity > res.guest_count || t.max_capacity < res.guest_count) return false

      const takenInSameSlot = reservations.value.some(r =>
        r.id !== res.id &&
        r.dining_table_id === t.id &&
        r.reservation_date === targetDate &&
        (Math.abs((Number(r.time_slot.slice(0,2))*60+Number(r.time_slot.slice(3,5))) - (Number(targetSlot.slice(0,2))*60+Number(targetSlot.slice(3,5)))) < (Math.max(r.guest_count, res.guest_count) > 6 ? 150 : 120)) &&
        !['cancelled', 'completed'].includes(r.status)
      )
      return !takenInSameSlot
    })
  }

  const loadOverview = async (fresh = false) => {
    if (isLoaded.value && !fresh) return
    if (overviewPromise && !fresh) return overviewPromise

    if (fresh || hasWarmCache.value) {
      isRefreshing.value = true
    } else {
      isLoading.value = true
    }
    loadError.value = ''

    const generation = ++dataGeneration
    const date = serviceDate.value
    const token = localStorage.getItem('auth_token')
    const currentRequest = () => generation === dataGeneration && date === serviceDate.value && token === localStorage.getItem('auth_token')
    overviewPromise = api.get(overviewEndpoint(), { params: { date, ...(fresh ? { fresh: 1 } : {}) } })
      .then((response) => {
        if (!currentRequest()) return
        const data = response.data.data || {}
        const version = response.data.version || ''
        applyPayload(data, version)
        syncAdminCache(true)
      })
      .catch((err) => {
        if (!currentRequest()) return
        loadError.value = err?.response?.data?.message || 'Unable to load operations data.'
        throw err
      })
      .finally(() => {
        if (generation !== dataGeneration) return
        isLoading.value = false
        isRefreshing.value = false
        overviewPromise = null
      })

    return overviewPromise
  }

  // Lightweight cross-PC version check: <2ms no-op when unchanged, seamless state merge when another admin or guest writes
  const checkForUpdates = async () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
    if (!localStorage.getItem('auth_token')) return
    if (overviewPromise || backgroundSyncPromise) return

    const generation = dataGeneration
    const date = serviceDate.value
    const token = localStorage.getItem('auth_token')
    const currentRequest = () => generation === dataGeneration && date === serviceDate.value && token === localStorage.getItem('auth_token')
    backgroundSyncPromise = api.get(overviewEndpoint(), {
      params: { date, ...(syncVersion.value ? { since: syncVersion.value } : {}) },
    })
      .then((response) => {
        if (!currentRequest()) return
        if (response.data?.unchanged) {
          if (response.data.version) {
            syncVersion.value = String(response.data.version)
          }
          return
        }
        const data = response.data?.data
        if (data) {
          applyPayload(data, response.data.version || '')
          syncAdminCache(true)
        }
      })
      .catch((err) => {
        if (!currentRequest()) return
        if ((err?.response?.status === 401 || err?.response?.status === 403) && authErrorCallback) {
          authErrorCallback(err)
        }
      })
      .finally(() => {
        if (generation !== dataGeneration) return
        backgroundSyncPromise = null
      })

    return backgroundSyncPromise
  }

  const startAutoSync = (onAuthError = null) => {
    if (onAuthError) authErrorCallback = onAuthError
    activeAutoSyncSubscribers += 1
    if (activeAutoSyncSubscribers > 1 || typeof window === 'undefined') return

    ensureBroadcastChannel()

    pollTimerId = window.setInterval(() => {
      checkForUpdates()
    }, AUTO_SYNC_INTERVAL_MS)

    focusHandler = () => {
      checkForUpdates()
    }
    visibilityHandler = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdates()
      }
    }
    storageHandler = (event) => {
      if (event.key === ADMIN_CACHE_KEY && event.newValue) {
        try {
          checkForUpdates()
        } catch {
          // Ignore malformed storage payload
        }
      }
    }

    window.addEventListener('focus', focusHandler)
    document.addEventListener('visibilitychange', visibilityHandler)
    window.addEventListener('storage', storageHandler)
  }

  const stopAutoSync = () => {
    activeAutoSyncSubscribers = Math.max(0, activeAutoSyncSubscribers - 1)
    if (activeAutoSyncSubscribers > 0 || typeof window === 'undefined') return

    if (pollTimerId) {
      window.clearInterval(pollTimerId)
      pollTimerId = null
    }
    if (focusHandler) {
      window.removeEventListener('focus', focusHandler)
      focusHandler = null
    }
    if (visibilityHandler) {
      document.removeEventListener('visibilitychange', visibilityHandler)
      visibilityHandler = null
    }
    if (storageHandler) {
      window.removeEventListener('storage', storageHandler)
      storageHandler = null
    }
  }

  const clearAdminData = () => {
    dataGeneration += 1
    overviewPromise = null
    backgroundSyncPromise = null
    isLoading.value = false
    isRefreshing.value = false
    reservations.value = []
    tables.value = []
    categories.value = []
    menuItems.value = []
    inventory.value = []
    verifiedRevenue.value = 0
    syncVersion.value = ''
    hasWarmCache.value = false
    isLoaded.value = false
    loadError.value = ''
    localStorage.removeItem(ADMIN_CACHE_KEY)
  }

  const stats = computed(() => {
    const totalReservations = reservations.value.length
    const pendingCount = reservations.value.filter(r => r.status === 'pending_verification' || r.payments?.some(p => p.status === 'pending_verification')).length
    const lowStockCount = inventory.value.filter(i => Boolean(i.is_low_stock)).length

    return {
      total_reservations: totalReservations,
      pending_count: pendingCount,
      verified_revenue: verifiedRevenue.value,
      low_stock_count: lowStockCount,
    }
  })

  return {
    stats,
    serviceDate,
    reservations,
    tables,
    categories,
    menuItems,
    inventory,
    isLoading,
    isRefreshing,
    isLoaded,
    loadError,
    loadOverview,
    checkForUpdates,
    startAutoSync,
    stopAutoSync,
    syncAdminCache,
    tablesForReservation,
    clearAdminData,
  }
}

if (typeof window !== 'undefined') window.addEventListener('roderick-session-cleared', () => {
  useAdminData().clearAdminData()
})
