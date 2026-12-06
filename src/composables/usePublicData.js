// Caches menu and dining areas in memory + localStorage so switching pages/reloads feels instant
import { ref } from 'vue'
import api from './useApi'

const PUBLIC_CACHE_KEY = 'roderick_public_cache_v2'

function readCachedPublicData() {
  try {
    const raw = localStorage.getItem(PUBLIC_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.items)) return null
    return parsed
  } catch {
    return null
  }
}

function writeCachedPublicData(payload) {
  try {
    localStorage.setItem(PUBLIC_CACHE_KEY, JSON.stringify({
      categories: payload.categories || [],
      items: payload.items || [],
      dining_areas: payload.dining_areas || [],
      cachedAt: Date.now(),
    }))
  } catch {
    // Ignore storage quota errors
  }
}

const initialCache = readCachedPublicData()
const categories = ref(initialCache?.categories || [])
const menuItems = ref(initialCache?.items || [])
const diningAreas = ref(initialCache?.dining_areas || [])
const menuLoaded = ref(false)
const areasLoaded = ref(false)

let lastLoadedAt = 0
let menuPromise = null
let areasPromise = null
let bootstrapPromise = null

export function usePublicData() {
  const loadBootstrap = async (force = false) => {
    if (menuLoaded.value && areasLoaded.value && !force && Date.now() - lastLoadedAt < 30000) return
    if (bootstrapPromise && !force) return bootstrapPromise

    bootstrapPromise = api.get('/bootstrap').then((response) => {
      lastLoadedAt = Date.now()
      const data = response.data.data || {}
      categories.value = data.categories || []
      menuItems.value = data.items || []
      diningAreas.value = data.dining_areas || []
      menuLoaded.value = true
      areasLoaded.value = true
      writeCachedPublicData({
        categories: categories.value,
        items: menuItems.value,
        dining_areas: diningAreas.value,
      })
    }).finally(() => {
      bootstrapPromise = null
    })

    return bootstrapPromise
  }

  const loadMenu = async (force = false) => {
    if (menuLoaded.value && !force && Date.now() - lastLoadedAt < 30000) return
    if (bootstrapPromise && !force) return bootstrapPromise
    if (menuPromise && !force) return menuPromise

    menuPromise = api.get('/menu').then((response) => {
      lastLoadedAt = Date.now()
      categories.value = response.data.data.categories || []
      menuItems.value = response.data.data.items || []
      menuLoaded.value = true
      writeCachedPublicData({
        categories: categories.value,
        items: menuItems.value,
        dining_areas: diningAreas.value,
      })
    }).finally(() => {
      menuPromise = null
    })

    return menuPromise
  }

  const loadDiningAreas = async (force = false) => {
    if (areasLoaded.value && !force && Date.now() - lastLoadedAt < 30000) return
    if (bootstrapPromise && !force) return bootstrapPromise
    if (areasPromise && !force) return areasPromise

    areasPromise = api.get('/dining-areas').then((response) => {
      diningAreas.value = response.data.data || []
      areasLoaded.value = true
      writeCachedPublicData({
        categories: categories.value,
        items: menuItems.value,
        dining_areas: diningAreas.value,
      })
    }).finally(() => {
      areasPromise = null
    })

    return areasPromise
  }

  const upsertMenuItem = (updatedItem) => {
    if (!updatedItem) return
    const normalized = {
      ...updatedItem,
      id: Number(updatedItem.id),
      category_id: Number(updatedItem.category_id),
      price: Number(updatedItem.price),
      is_available: Boolean(updatedItem.is_available),
    }

    if (!normalized.is_available) {
      menuItems.value = menuItems.value.filter(i => Number(i.id) !== normalized.id)
    } else {
      const idx = menuItems.value.findIndex(i => Number(i.id) === normalized.id)
      if (idx >= 0) {
        menuItems.value[idx] = { ...menuItems.value[idx], ...normalized }
      } else {
        menuItems.value = [...menuItems.value, normalized]
      }
    }

    writeCachedPublicData({
      categories: categories.value,
      items: menuItems.value,
      dining_areas: diningAreas.value,
    })
  }

  const removeMenuItem = (id) => {
    menuItems.value = menuItems.value.filter(i => Number(i.id) !== Number(id))
    writeCachedPublicData({
      categories: categories.value,
      items: menuItems.value,
      dining_areas: diningAreas.value,
    })
  }

  return {
    categories,
    menuItems,
    diningAreas,
    menuLoaded,
    areasLoaded,
    loadBootstrap,
    loadMenu,
    loadDiningAreas,
    upsertMenuItem,
    removeMenuItem,
  }
}
