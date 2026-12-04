<script setup>
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { Plus, Pencil, Trash2, Loader2, UtensilsCrossed, Upload, X, AlertTriangle } from 'lucide-vue-next'
import api from '../../composables/useApi'
import { useAuth } from '../../composables/useAuth'
import { useAdminData } from '../../composables/useAdminData'
import { usePublicData } from '../../composables/usePublicData'
import { prepareImageForUpload } from '../../utils/imageUpload'
import { scrollToFirstError } from '../../utils/formScroll'
import AdminHeader from '../../components/admin/AdminHeader.vue'
import LuxSelect from '../../components/ui/LuxSelect.vue'
import LuxCheckbox from '../../components/ui/LuxCheckbox.vue'

const router = useRouter()
const { logout } = useAuth()
const { categories, menuItems, isLoading, loadError, loadOverview, syncAdminCache, clearAdminData } = useAdminData()
const { upsertMenuItem, removeMenuItem } = usePublicData()

const selectedCategoryFilter = ref('all')
const currentPage = ref(1)
const PAGE_SIZE = 12
const brokenImages = ref({})
const bannerMessage = ref('')

// Add / Edit Dish Modal state
const isDishModalOpen = ref(false)
const editingItemId = ref(null)
const form = ref({
  category_id: '',
  name: '',
  price: '',
  description: '',
  is_available: true,
  current_stock: 12,
  unit: 'cuts',
  minimum_threshold: 4,
  imageFile: null,
  previewUrl: null,
})

const UNIT_OPTIONS = ['cuts', 'bottles', 'pieces', 'kg', 'grams', 'liters'].map(u => ({ value: u, label: u }))

const defaultUnitForCategory = (categoryId) => {
  const cat = categories.value.find(c => Number(c.id) === Number(categoryId))
  const lower = (cat?.name || '').toLowerCase()
  if (lower.includes('wine')) return 'bottles'
  if (lower.includes('steak')) return 'cuts'
  return 'pieces'
}
const fileInputRef = ref(null)
const dishModalRef = ref(null)
const isSaving = ref(false)
const modalError = ref('')
const fieldErrors = ref({})
const isDeleteModalOpen = ref(false)
const deleteConfirmName = ref('')
const deleteModalError = ref('')
const deletingItemTarget = ref(null)
const isDeleting = ref(false)

const deleteNameMatches = computed(() => {
  return deleteConfirmName.value.trim().toLowerCase() === 'confirm'
})

const categoryOptions = computed(() => {
  return categories.value.map(c => ({ value: c.id, label: c.name }))
})

const scrollModalError = async () => {
  await nextTick()
  scrollToFirstError(dishModalRef.value)
}

const clearFieldError = (field) => {
  if (fieldErrors.value[field]) {
    delete fieldErrors.value[field]
  }
}

onMounted(async () => {
  try {
    await loadOverview(false)
  } catch (err) {
    if (err?.response?.status === 401 || err?.response?.status === 403) {
      clearAdminData()
      await logout()
      router.replace('/admin/login')
    }
  }
})

const filteredMenuItems = computed(() => {
  if (selectedCategoryFilter.value === 'all') return menuItems.value
  return menuItems.value.filter(i => Number(i.category_id) === Number(selectedCategoryFilter.value))
})

const CATEGORY_PREVIEW_LIMIT = 6

const totalPages = computed(() => Math.max(1, Math.ceil(filteredMenuItems.value.length / PAGE_SIZE)))

const paginatedMenuItems = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return filteredMenuItems.value.slice(start, start + PAGE_SIZE)
})

const menuSections = computed(() => {
  if (selectedCategoryFilter.value !== 'all') {
    return [{
      id: selectedCategoryFilter.value,
      name: null,
      items: paginatedMenuItems.value,
      totalCount: filteredMenuItems.value.length,
    }]
  }

  const byCategory = new Map()
  for (const cat of categories.value) {
    byCategory.set(Number(cat.id), {
      id: cat.id,
      name: cat.name,
      items: [],
    })
  }

  for (const item of menuItems.value) {
    const catId = Number(item.category_id)
    if (!byCategory.has(catId)) {
      byCategory.set(catId, {
        id: catId,
        name: item.category || 'Other',
        items: [],
      })
    }
    byCategory.get(catId).items.push(item)
  }

  return Array.from(byCategory.values())
    .filter(sec => sec.items.length > 0)
    .map(sec => ({
      ...sec,
      totalCount: sec.items.length,
      items: sec.items.slice(0, CATEGORY_PREVIEW_LIMIT),
    }))
})

const openCategoryTab = (categoryId) => {
  selectedCategoryFilter.value = categoryId
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

watch(selectedCategoryFilter, () => {
  currentPage.value = 1
})

watch(totalPages, (pages) => {
  if (currentPage.value > pages) {
    currentPage.value = pages
  }
})

const goToPage = (page) => {
  if (page < 1 || page > totalPages.value) return
  currentPage.value = page
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const cleanupTempPreview = () => {
  if (form.value.previewUrl && form.value.previewUrl.startsWith('blob:')) {
    URL.revokeObjectURL(form.value.previewUrl)
  }
}

const openAddModal = () => {
  cleanupTempPreview()
  const defaultCatId = categories.value[0]?.id || ''
  editingItemId.value = null
  deletingItemTarget.value = null
  isDeleteModalOpen.value = false
  deleteConfirmName.value = ''
  deleteModalError.value = ''
  form.value = {
    category_id: defaultCatId,
    name: '',
    price: '',
    description: '',
    is_available: true,
    current_stock: 12,
    unit: defaultUnitForCategory(defaultCatId),
    minimum_threshold: 4,
    imageFile: null,
    previewUrl: null,
  }
  modalError.value = ''
  fieldErrors.value = {}
  isDishModalOpen.value = true
}

const handleCategorySelect = (val) => {
  clearFieldError('category_id')
  if (!editingItemId.value) {
    form.value.unit = defaultUnitForCategory(val)
  }
}

const openEditModal = (item) => {
  cleanupTempPreview()
  editingItemId.value = item.id
  deletingItemTarget.value = { id: item.id, name: item.name }
  isDeleteModalOpen.value = false
  deleteConfirmName.value = ''
  deleteModalError.value = ''
  form.value = {
    category_id: item.category_id,
    name: item.name,
    price: item.price,
    description: item.description,
    is_available: Boolean(item.is_available),
    current_stock: item.stock_remaining ?? 12,
    unit: item.inventory_unit || defaultUnitForCategory(item.category_id),
    minimum_threshold: item.minimum_threshold ?? 4,
    imageFile: null,
    previewUrl: brokenImages.value[item.id] ? null : (item.image_url || null),
  }
  modalError.value = ''
  fieldErrors.value = {}
  isDishModalOpen.value = true
}

const closeModal = () => {
  if (isSaving.value || isDeleting.value) return
  cleanupTempPreview()
  isDeleteModalOpen.value = false
  isDishModalOpen.value = false
}

const openDeleteConfirmModal = () => {
  if (!editingItemId.value) return
  deletingItemTarget.value = {
    id: editingItemId.value,
    name: deletingItemTarget.value?.name || form.value.name,
  }
  deleteConfirmName.value = ''
  deleteModalError.value = ''
  isDeleteModalOpen.value = true
}

const closeDeleteModal = () => {
  if (isDeleting.value) return
  isDeleteModalOpen.value = false
  deleteConfirmName.value = ''
  deleteModalError.value = ''
}

const handleFilePick = async (event) => {
  const raw = event.target.files?.[0]
  if (!raw) return

  clearFieldError('image')
  modalError.value = ''
  try {
    const file = await prepareImageForUpload(raw, {
      maxDimension: 1400,
      quality: 0.85,
      maxBytes: 2 * 1024 * 1024,
    })
    cleanupTempPreview()
    form.value.imageFile = file
    form.value.previewUrl = URL.createObjectURL(file)
  } catch (err) {
    event.target.value = ''
    fieldErrors.value.image = err.message
  }
}

const handleSaveDish = async () => {
  modalError.value = ''
  fieldErrors.value = {}

  if (!String(form.value.name || '').trim()) fieldErrors.value.name = 'Item name is required.'
  if (!form.value.category_id) fieldErrors.value.category_id = 'Category is required.'
  if (form.value.price === '' || form.value.price === null || Number(form.value.price) < 0) {
    fieldErrors.value.price = 'Enter a valid price.'
  }
  if (!String(form.value.description || '').trim()) fieldErrors.value.description = 'Description is required.'
  if (form.value.current_stock === '' || form.value.current_stock === null || Number(form.value.current_stock) < 0) {
    fieldErrors.value.current_stock = 'Enter valid stock quantity.'
  }
  if (form.value.minimum_threshold === '' || form.value.minimum_threshold === null || Number(form.value.minimum_threshold) < 0) {
    fieldErrors.value.minimum_threshold = 'Enter valid alert threshold.'
  }
  if (Object.keys(fieldErrors.value).length > 0) {
    await scrollModalError()
    return
  }

  isSaving.value = true

  try {
    const fd = new FormData()
    fd.append('category_id', String(form.value.category_id))
    fd.append('name', form.value.name)
    fd.append('price', String(form.value.price))
    fd.append('description', form.value.description)
    fd.append('is_available', form.value.is_available ? '1' : '0')
    fd.append('unit', form.value.unit || defaultUnitForCategory(form.value.category_id))
    fd.append('current_stock', String(Number(form.value.current_stock)))
    fd.append('minimum_threshold', String(Number(form.value.minimum_threshold)))
    if (form.value.imageFile) {
      fd.append('image', form.value.imageFile)
    }

    if (editingItemId.value) {
      fd.append('_method', 'PUT')
      const response = await api.post(`/admin/menu-items/${editingItemId.value}`, fd)
      const updated = response.data.data
      const idx = menuItems.value.findIndex(m => Number(m.id) === Number(editingItemId.value))
      if (idx >= 0) menuItems.value[idx] = updated
      delete brokenImages.value[updated.id]
      upsertMenuItem(updated)
      syncAdminCache()
      loadOverview(true).catch(() => {})
      bannerMessage.value = `Updated "${updated.name}".`
    } else {
      const response = await api.post('/admin/menu-items', fd)
      const created = response.data.data
      menuItems.value = [...menuItems.value, created]
      upsertMenuItem(created)
      syncAdminCache()
      loadOverview(true).catch(() => {})
      bannerMessage.value = `Added "${created.name}" & synced inventory.`
    }

    cleanupTempPreview()
    isDishModalOpen.value = false
  } catch (err) {
    const errors = err?.response?.data?.errors
    if (errors) {
      for (const [key, messages] of Object.entries(errors)) {
        if (messages?.[0]) fieldErrors.value[key] = messages[0]
      }
      if (Object.keys(fieldErrors.value).length === 0) {
        const firstKey = Object.keys(errors)[0]
        modalError.value = errors[firstKey]?.[0] || 'Validation failed.'
      }
    } else {
      modalError.value = err?.response?.data?.message || 'Unable to save menu item.'
    }
    await scrollModalError()
  } finally {
    isSaving.value = false
  }
}

const handleDeleteDish = async () => {
  if (!deletingItemTarget.value || !deleteNameMatches.value) return
  deleteModalError.value = ''
  isDeleting.value = true

  try {
    const { id, name } = deletingItemTarget.value
    await api.delete(`/admin/menu-items/${id}`)
    menuItems.value = menuItems.value.filter(m => Number(m.id) !== Number(id))
    removeMenuItem(id)
    syncAdminCache()
    loadOverview(true).catch(() => {})
    cleanupTempPreview()
    isDeleteModalOpen.value = false
    isDishModalOpen.value = false
    bannerMessage.value = `Deleted "${name}".`
  } catch (err) {
    deleteModalError.value = err?.response?.data?.message || 'Unable to delete item.'
  } finally {
    isDeleting.value = false
  }
}

const markBroken = (id) => {
  brokenImages.value = { ...brokenImages.value, [id]: true }
}
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory flex flex-col">
    <AdminHeader />

    <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <!-- Top Bar -->
      <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-brass-400/15">
        <div class="flex flex-wrap items-center gap-3">
          <h1 class="font-cinzel text-base sm:text-lg tracking-[0.18em] text-ivory uppercase">
            Menu
          </h1>
          <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
            <button
              @click="selectedCategoryFilter = 'all'"
              class="px-3 py-1 rounded border transition-colors"
              :class="selectedCategoryFilter === 'all'
                ? 'bg-brass-400 text-obsidian-950 border-brass-400 font-bold'
                : 'bg-espresso-900 border-brass-400/20 text-ivory-muted hover:text-ivory'"
            >
              All
            </button>
            <button
              v-for="cat in categories"
              :key="cat.id"
              @click="selectedCategoryFilter = cat.id"
              class="px-3 py-1 rounded border transition-colors"
              :class="Number(selectedCategoryFilter) === Number(cat.id)
                ? 'bg-brass-400 text-obsidian-950 border-brass-400 font-bold'
                : 'bg-espresso-900 border-brass-400/20 text-ivory-muted hover:text-ivory'"
            >
              {{ cat.name }}
            </button>
          </div>
        </div>

        <button
          @click="openAddModal"
          class="px-4 py-2 rounded bg-brass-400 text-obsidian-950 text-xs font-bold uppercase tracking-wider hover:bg-brass-300 inline-flex items-center gap-1.5"
        >
          <Plus class="w-4 h-4" />
          <span>Add Item</span>
        </button>
      </div>

      <div v-if="loadError" class="p-3 rounded-lg bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs">
        {{ loadError }}
      </div>
      <div v-if="bannerMessage" class="p-3 rounded-lg bg-emerald-950/60 border border-emerald-500/50 text-emerald-200 text-xs flex items-center justify-between">
        <span>{{ bannerMessage }}</span>
        <button @click="bannerMessage = ''" class="text-emerald-300 hover:text-white"><X class="w-4 h-4" /></button>
      </div>

      <!-- Loading Skeleton -->
      <div v-if="isLoading" class="grid grid-cols-1 md:grid-cols-2 gap-3 animate-pulse">
        <div v-for="n in 6" :key="n" class="h-20 bg-espresso-900 border border-brass-400/15 rounded-lg"></div>
      </div>

      <!-- Empty State -->
      <div v-else-if="menuSections.length === 0" class="py-14 px-4 flex flex-col items-center justify-center gap-2.5 text-center text-xs text-ivory-muted bg-espresso-900 border border-brass-400/20 rounded-lg">
        <UtensilsCrossed class="w-8 h-8 text-brass-400/55" />
        <span>No dishes found in this category.</span>
      </div>

      <!-- Clean Menu Grid (Grouped by Category in All) -->
      <div v-else class="space-y-6">
        <section v-for="section in menuSections" :key="section.id" class="space-y-2.5">
          <div v-if="section.name" class="flex items-center gap-3">
            <h2 class="font-cinzel text-xs font-bold tracking-[0.2em] text-brass-400 uppercase flex-shrink-0">
              {{ section.name }}
            </h2>
            <div class="h-px flex-1 bg-brass-400/20"></div>
            <button
              v-if="section.totalCount > CATEGORY_PREVIEW_LIMIT"
              type="button"
              @click="openCategoryTab(section.id)"
              class="px-2.5 py-0.5 rounded border border-brass-400/35 text-[11px] font-mono text-brass-300 hover:bg-brass-400/10 hover:text-brass-200 inline-flex items-center gap-1 flex-shrink-0 transition-colors"
            >
              <span>More (+{{ section.totalCount - CATEGORY_PREVIEW_LIMIT }}) →</span>
            </button>
            <span v-else class="text-[11px] font-mono text-ivory-muted flex-shrink-0">
              {{ section.totalCount }}
            </span>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div
              v-for="item in section.items"
              :key="item.id"
              class="p-3.5 bg-espresso-900 border border-brass-400/20 rounded-lg flex items-center justify-between gap-3 text-xs hover:border-brass-400/40 transition-colors"
            >
              <div class="flex items-center gap-3.5 min-w-0">
                <div class="w-14 h-14 rounded bg-obsidian-950 border border-brass-400/25 overflow-hidden flex-shrink-0 flex items-center justify-center">
                  <img
                    v-if="item.image_url && !brokenImages[item.id]"
                    :src="item.image_url"
                    :alt="item.name"
                    loading="lazy"
                    decoding="async"
                    @error="markBroken(item.id)"
                    class="w-full h-full object-cover"
                  />
                  <UtensilsCrossed v-else class="w-5 h-5 text-brass-400/40" />
                </div>

                <div class="min-w-0 space-y-1">
                  <div class="font-semibold text-ivory truncate text-sm">{{ item.name }}</div>
                  <div class="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                    <span class="text-brass-400 font-bold">₱{{ Number(item.price).toLocaleString() }}</span>
                    <span class="text-ivory-muted">• {{ item.category }}</span>
                    <span
                      class="px-1.5 py-0.5 rounded text-[9px] uppercase border"
                      :class="item.is_available && item.in_stock !== false
                        ? 'border-emerald-500/35 text-emerald-400 bg-emerald-500/10'
                        : 'border-rose-500/35 text-rose-400 bg-rose-500/10'"
                    >
                      {{ !item.is_available ? 'Hidden' : item.in_stock === false ? 'Out of Stock' : 'Available' }}
                    </span>
                    <span
                      v-if="item.stock_remaining !== null && item.stock_remaining !== undefined"
                      class="px-1.5 py-0.5 rounded text-[9px] uppercase border"
                      :class="item.stock_remaining <= 0
                        ? 'border-rose-500/35 text-rose-300 bg-rose-500/10'
                        : item.is_low_stock
                          ? 'border-amber-500/35 text-amber-300 bg-amber-500/10'
                          : 'border-brass-400/25 text-ivory-muted bg-obsidian-950/60'"
                    >
                      {{ item.stock_remaining }} {{ item.inventory_unit || 'left' }}
                    </span>
                  </div>
                </div>
              </div>

              <button
                @click="openEditModal(item)"
                class="px-3 py-1.5 rounded border border-brass-400/40 text-brass-300 text-[11px] font-semibold uppercase tracking-wider hover:bg-brass-400/10 inline-flex items-center gap-1.5 flex-shrink-0"
              >
                <Pencil class="w-3 h-3" />
                <span>Edit</span>
              </button>
            </div>
          </div>
        </section>

        <!-- Pagination (shown inside a specific category when exceeding 12 items) -->
        <div v-if="selectedCategoryFilter !== 'all' && totalPages > 1" class="pt-2 flex items-center justify-between text-xs font-mono">
          <span class="text-ivory-muted">
            Page {{ currentPage }} of {{ totalPages }} ({{ filteredMenuItems.length }} items)
          </span>
          <div class="flex items-center gap-1.5">
            <button
              @click="goToPage(currentPage - 1)"
              :disabled="currentPage === 1"
              class="px-3 py-1.5 rounded border border-brass-400/25 bg-espresso-900 text-ivory-muted hover:text-ivory disabled:opacity-35"
            >
              Prev
            </button>
            <button
              v-for="page in totalPages"
              :key="page"
              @click="goToPage(page)"
              class="w-8 h-8 rounded border transition-colors"
              :class="page === currentPage
                ? 'bg-brass-400 text-obsidian-950 border-brass-400 font-bold'
                : 'bg-espresso-900 border-brass-400/25 text-ivory-muted hover:text-ivory'"
            >
              {{ page }}
            </button>
            <button
              @click="goToPage(currentPage + 1)"
              :disabled="currentPage === totalPages"
              class="px-3 py-1.5 rounded border border-brass-400/25 bg-espresso-900 text-ivory-muted hover:text-ivory disabled:opacity-35"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </main>

    <!-- Add / Edit Dish Modal -->
    <div
      v-if="isDishModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/85"
      @click.self="closeModal"
    >
      <div ref="dishModalRef" class="w-full max-w-lg bg-espresso-900 border border-brass-400/40 rounded-xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div class="h-1 w-full bg-gradient-to-r from-brass-400/20 via-brass-400 to-brass-400/20 flex-shrink-0"></div>

        <div class="px-6 py-4 border-b border-brass-400/20 flex items-center justify-between flex-shrink-0">
          <h2 class="font-cinzel text-sm font-bold tracking-widest uppercase text-ivory">
            {{ editingItemId ? 'Edit Menu Item' : 'Add Menu Item' }}
          </h2>
          <button @click="closeModal" class="text-ivory-muted hover:text-ivory p-1"><X class="w-4 h-4" /></button>
        </div>

        <form @submit.prevent="handleSaveDish" novalidate class="p-6 space-y-4 text-xs overflow-y-auto">
          <!-- Photo Preview + Upload Trigger -->
          <div class="flex items-center gap-4" :data-error="Boolean(fieldErrors.image)">
            <div
              class="w-20 h-20 rounded-lg bg-obsidian-950 border overflow-hidden flex-shrink-0 flex items-center justify-center"
              :class="fieldErrors.image ? 'border-rose-500' : 'border-brass-400/30'"
            >
              <img v-if="form.previewUrl" :src="form.previewUrl" alt="Preview" class="w-full h-full object-cover" />
              <UtensilsCrossed v-else class="w-6 h-6 text-brass-400/40" />
            </div>
            <div class="space-y-1.5 flex-1">
              <label
                class="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded border text-xs font-semibold uppercase tracking-wider hover:bg-brass-400/10"
                :class="fieldErrors.image ? 'border-rose-500 text-rose-300' : 'border-brass-400/40 text-brass-300'"
              >
                <Upload class="w-3.5 h-3.5" />
                <span>{{ form.previewUrl ? 'Change Photo' : 'Upload Photo' }}</span>
                <input ref="fileInputRef" type="file" accept="image/*,.avif,.webp,.jpg,.jpeg,.png" class="hidden" @change="handleFilePick" />
              </label>
              <p v-if="fieldErrors.image" class="text-[11px] text-rose-400">{{ fieldErrors.image }}</p>
              <p v-else class="text-[11px] text-ivory-muted">JPG, PNG, WebP, or AVIF (automatically optimized before upload).</p>
            </div>
          </div>

          <!-- Name -->
          <div :data-error="Boolean(fieldErrors.name)">
            <label class="block text-[10px] font-mono uppercase tracking-wider text-brass-400 mb-1">Item Name</label>
            <input
              v-model="form.name"
              type="text"
              @input="clearFieldError('name')"
              placeholder="e.g. 45-Day Dry-Aged Tomahawk (1.2kg)"
              class="w-full bg-obsidian-950 border rounded px-3 py-2 text-base sm:text-xs text-ivory focus:outline-none"
              :class="fieldErrors.name ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
            />
            <p v-if="fieldErrors.name" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.name }}</p>
          </div>

          <!-- Category & Price -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div :data-error="Boolean(fieldErrors.category_id)">
              <label class="block text-[10px] font-mono uppercase tracking-wider text-brass-400 mb-1">Category</label>
              <LuxSelect
                v-model="form.category_id"
                :options="categoryOptions"
                :error="Boolean(fieldErrors.category_id)"
                trigger-class="text-base sm:text-xs"
                @change="handleCategorySelect"
              />
              <p v-if="fieldErrors.category_id" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.category_id }}</p>
            </div>
            <div :data-error="Boolean(fieldErrors.price)">
              <label class="block text-[10px] font-mono uppercase tracking-wider text-brass-400 mb-1">Price (PHP)</label>
              <input
                v-model="form.price"
                type="number"
                step="0.01"
                min="0"
                @input="clearFieldError('price')"
                class="w-full bg-obsidian-950 border rounded px-3 py-2 text-base sm:text-xs text-ivory font-mono focus:outline-none"
                :class="fieldErrors.price ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
              />
              <p v-if="fieldErrors.price" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.price }}</p>
            </div>
          </div>

          <!-- Linked Inventory Setup (Auto-synced on add & edit) -->
          <div class="p-3 rounded-lg bg-obsidian-950/55 border border-brass-400/20 space-y-2.5">
            <div class="text-[10px] font-mono uppercase tracking-wider text-brass-400">
              Inventory Stock (Auto-Synced)
            </div>
            <div class="grid grid-cols-3 gap-2.5">
              <div :data-error="Boolean(fieldErrors.current_stock)">
                <label class="block text-[9px] font-mono uppercase text-ivory-muted mb-1">Stock Qty</label>
                <input
                  v-model="form.current_stock"
                  type="number"
                  step="1"
                  min="0"
                  @input="clearFieldError('current_stock')"
                  class="w-full bg-obsidian-950 border rounded px-2.5 py-2 text-base sm:text-xs text-ivory font-mono focus:outline-none"
                  :class="fieldErrors.current_stock ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
                />
              </div>
              <div>
                <label class="block text-[9px] font-mono uppercase text-ivory-muted mb-1">Unit</label>
                <LuxSelect
                  v-model="form.unit"
                  :options="UNIT_OPTIONS"
                  trigger-class="text-base sm:text-xs"
                />
              </div>
              <div :data-error="Boolean(fieldErrors.minimum_threshold)">
                <label class="block text-[9px] font-mono uppercase text-ivory-muted mb-1">Alert At</label>
                <input
                  v-model="form.minimum_threshold"
                  type="number"
                  step="1"
                  min="0"
                  @input="clearFieldError('minimum_threshold')"
                  class="w-full bg-obsidian-950 border rounded px-2.5 py-2 text-base sm:text-xs text-ivory font-mono focus:outline-none"
                  :class="fieldErrors.minimum_threshold ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
                />
              </div>
            </div>
            <p v-if="fieldErrors.current_stock || fieldErrors.minimum_threshold" class="text-[11px] text-rose-400">
              {{ fieldErrors.current_stock || fieldErrors.minimum_threshold }}
            </p>
          </div>

          <!-- Description -->
          <div :data-error="Boolean(fieldErrors.description)">
            <label class="block text-[10px] font-mono uppercase tracking-wider text-brass-400 mb-1">Description</label>
            <textarea
              v-model="form.description"
              rows="2"
              @input="clearFieldError('description')"
              class="w-full bg-obsidian-950 border rounded px-3 py-2 text-base sm:text-xs text-ivory focus:outline-none"
              :class="fieldErrors.description ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
            ></textarea>
            <p v-if="fieldErrors.description" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.description }}</p>
          </div>

          <!-- Availability -->
          <div>
            <LuxCheckbox v-model="form.is_available" label="Available on public menu" />
          </div>

          <p v-if="modalError" role="alert" :data-error="true" class="p-2.5 rounded bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs">
            {{ modalError }}
          </p>

          <!-- Modal Footer Actions -->
          <div class="pt-3 border-t border-brass-400/20 flex flex-wrap items-center justify-between gap-3">
            <div v-if="editingItemId">
              <button
                @click="openDeleteConfirmModal"
                type="button"
                :disabled="isSaving || isDeleting"
                class="px-3 py-2 rounded border border-rose-500/40 text-rose-300 text-xs hover:bg-rose-500/10 inline-flex items-center gap-1.5"
              >
                <Trash2 class="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
            <div v-else></div>

            <div class="flex items-center gap-2">
              <button @click="closeModal" type="button" :disabled="isSaving || isDeleting" class="px-4 py-2 text-ivory-muted hover:text-ivory">
                Cancel
              </button>
              <button
                type="submit"
                :disabled="isSaving || isDeleting"
                class="px-5 py-2 rounded bg-brass-400 text-obsidian-950 font-bold uppercase tracking-wider hover:bg-brass-300 inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Loader2 v-if="isSaving" class="w-3.5 h-3.5 animate-spin" />
                <span>{{ isSaving ? 'Saving...' : editingItemId ? 'Save Changes' : 'Add Item' }}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>

    <!-- Type-to-Confirm Dish Deletion Pop-Up -->
    <div
      v-if="isDeleteModalOpen && deletingItemTarget"
      class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-obsidian-950/90"
      @click.self="closeDeleteModal"
    >
      <div class="w-full max-w-md bg-espresso-900 border border-rose-500/45 rounded-xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div class="h-1 w-full bg-gradient-to-r from-rose-500/20 via-rose-500 to-rose-500/20 flex-shrink-0"></div>

        <div class="px-6 py-4 border-b border-brass-400/20 flex items-center justify-between flex-shrink-0">
          <div class="flex items-center gap-2.5 text-rose-300">
            <AlertTriangle class="w-4 h-4 flex-shrink-0" />
            <h3 class="font-cinzel text-sm font-bold tracking-widest uppercase">Confirm Deletion</h3>
          </div>
          <button type="button" @click="closeDeleteModal" class="text-ivory-muted hover:text-ivory p-1">
            <X class="w-4 h-4" />
          </button>
        </div>

        <form @submit.prevent="handleDeleteDish" class="p-6 space-y-4 text-xs overflow-y-auto">
          <p class="text-ivory-muted leading-relaxed">
            To permanently remove <span class="text-ivory font-semibold">{{ deletingItemTarget.name }}</span> from the menu, type <span class="font-mono text-rose-300 font-semibold">confirm</span> below:
          </p>

          <div>
            <input
              v-model="deleteConfirmName"
              type="text"
              autocomplete="off"
              @input="deleteModalError = ''"
              placeholder="confirm"
              class="w-full bg-obsidian-950 border rounded-lg px-3 py-2 text-base sm:text-xs font-mono text-ivory focus:outline-none"
              :class="deleteConfirmName && !deleteNameMatches
                ? 'border-rose-500/60 focus:border-rose-400'
                : deleteNameMatches
                  ? 'border-emerald-500/70 focus:border-emerald-400'
                  : 'border-brass-400/30 focus:border-brass-400'"
            />
          </div>

          <p v-if="deleteModalError" role="alert" class="p-2.5 rounded bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs">
            {{ deleteModalError }}
          </p>

          <div class="pt-2 border-t border-brass-400/20 flex items-center justify-end gap-2">
            <button
              type="button"
              @click="closeDeleteModal"
              :disabled="isDeleting"
              class="px-4 py-2 text-xs text-ivory-muted hover:text-ivory disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              :disabled="!deleteNameMatches || isDeleting"
              class="px-4 py-2 rounded bg-rose-600 text-white text-xs font-bold uppercase tracking-wider hover:bg-rose-500 inline-flex items-center gap-1.5 disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <Loader2 v-if="isDeleting" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ isDeleting ? 'Deleting...' : 'Delete Dish' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
