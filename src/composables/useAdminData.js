// Shared reactive admin store + localStorage hydration so Bookings, Menu, and Inventory load instantaneously
import { ref } from 'vue'
import api from './useApi'

const ADMIN_CACHE_KEY = 'roderick_admin_cache_v2'

function readCachedAdminData() {
  try {
    if (!localStorage.getItem('auth_token')) return null
    const raw = localStorage.getItem(ADMIN_CACHE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function writeCachedAdminData(payload) {
  try {
    localStorage.setItem(ADMIN_CACHE_KEY, JSON.stringify(payload))
  } catch {
    // Ignore storage quota errors
  }
}

const initialAdminCache = readCachedAdminData()
const reservations = ref(initialAdminCache?.reservations || [])
const tables = ref(initialAdminCache?.tables || [])
const categories = ref(initialAdminCache?.categories || [])
const menuItems = ref(initialAdminCache?.menu_items || [])
const inventory = ref(initialAdminCache?.inventory || [])
const hasWarmCache = ref(Boolean(initialAdminCache))

const isLoading = ref(false)
const isRefreshing = ref(false)
const isLoaded = ref(false)
const loadError = ref('')

let overviewPromise = null

export function useAdminData() {
  const syncAdminCache = () => {
    writeCachedAdminData({
      reservations: reservations.value,
      tables: tables.value,
      categories: categories.value,
      menu_items: menuItems.value,
      inventory: inventory.value,
    })
  }

  const tablesForReservation = (res) => {
    if (!res) return []
    return tables.value.filter(t => {
      if (t.dining_area_id !== res.dining_area_id || t.status === 'maintenance') return false
      if (t.min_capacity > res.guest_count || t.max_capacity < res.guest_count) return false

      const takenInSameSlot = reservations.value.some(r =>
        r.id !== res.id &&
        r.dining_table_id === t.id &&
        r.reservation_date === res.reservation_date &&
        r.time_slot === res.time_slot &&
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

    overviewPromise = api.get('/admin/overview', fresh ? { params: { fresh: 1 } } : undefined)
      .then((response) => {
        const data = response.data.data || {}
        reservations.value = data.reservations || []
        tables.value = data.tables || []
        categories.value = data.categories || []
        menuItems.value = data.menu_items || []
        inventory.value = data.inventory || []
        hasWarmCache.value = true
        isLoaded.value = true
        syncAdminCache()
      })
      .catch((err) => {
        loadError.value = err?.response?.data?.message || 'Unable to load operations data.'
        throw err
      })
      .finally(() => {
        isLoading.value = false
        isRefreshing.value = false
        overviewPromise = null
      })

    return overviewPromise
  }

  const clearAdminData = () => {
    reservations.value = []
    tables.value = []
    categories.value = []
    menuItems.value = []
    inventory.value = []
    hasWarmCache.value = false
    isLoaded.value = false
    loadError.value = ''
    localStorage.removeItem(ADMIN_CACHE_KEY)
  }

  return {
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
    syncAdminCache,
    tablesForReservation,
    clearAdminData,
  }
}
