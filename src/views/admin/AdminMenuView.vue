<script setup>
import { menuGroups } from '../../utils/skeletonLayout'
import DishPhoto from '../../components/ui/DishPhoto.vue'
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { Plus, Pencil, Trash2, UtensilsCrossed, Upload, X, AlertTriangle, Loader2 } from 'lucide-vue-next'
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
const { logout, role } = useAuth()
const { categories, menuItems, isLoading, loadError, loadOverview, syncAdminCache, clearAdminData } = useAdminData()
const { upsertMenuItem, removeMenuItem } = usePublicData()

const stockSortOptions = [
  { value: 'lowest', label: 'Stock: Lowest First' },
  { value: 'highest', label: 'Stock: Highest First' },
  { value: 'default', label: 'Sort: Default' },
]

const selectedCategoryFilter = ref('all')
const stockSortOrder = ref('lowest')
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
  current_stock: 0,
  imageFile: null,
  previewUrl: null,
})

const updatingDish = ref(null)
const availabilityError = ref('')
const toggleDish = async (item) => {
  if (updatingDish.value !== null) return
  updatingDish.value = item.id
  availabilityError.value = ''
  try {
    const response = await api.patch('/admin/menu-items/' + item.id + '/availability')
    Object.assign(item, response.data.data)
    await loadOverview(true)
  } catch (error) {
    availabilityError.value = error?.response?.data?.message || 'Unable to update dish availability.'
  } finally {
    updatingDish.value = null
  }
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
      router.replace('/')
    }
  }
})

const sortMenuItems = (list) => {
  const copy = [...list]
  if (stockSortOrder.value === 'lowest') {
    copy.sort((a, b) => Number(a.stock_remaining ?? Number.MAX_SAFE_INTEGER) - Number(b.stock_remaining ?? Number.MAX_SAFE_INTEGER) || a.name.localeCompare(b.name))
  } else if (stockSortOrder.value === 'highest') {
    copy.sort((a, b) => Number(b.stock_remaining ?? -1) - Number(a.stock_remaining ?? -1) || a.name.localeCompare(b.name))
  }
  return copy
}

const filteredMenuItems = computed(() => {
  const list = selectedCategoryFilter.value === 'all'
    ? menuItems.value
    : menuItems.value.filter(i => Number(i.category_id) === Number(selectedCategoryFilter.value))
  return sortMenuItems(list)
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
    .map(sec => {
      const sorted = sortMenuItems(sec.items)
      return {
        ...sec,
        totalCount: sorted.length,
        items: sorted.slice(0, CATEGORY_PREVIEW_LIMIT),
      }
    })
})

const openCategoryTab = (categoryId) => {
  selectedCategoryFilter.value = categoryId
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

watch([selectedCategoryFilter, stockSortOrder], () => {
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
    current_stock: 0,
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
    current_stock: item.stock_remaining ?? 0,
    imageFile: null,
    previewUrl: brokenImages.value[item.id] === item.image_url ? null : (item.image_url || null),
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

const isPreparingImage = ref(false)
const handleFilePick = async (event) => {
  const raw = event.target.files?.[0]
  if (!raw) return

  clearFieldError('image')
  modalError.value = ''
  isPreparingImage.value = true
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
  } finally {
    isPreparingImage.value = false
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
  if (!editingItemId.value && (form.value.current_stock === '' || form.value.current_stock === null || !Number.isInteger(Number(form.value.current_stock)) || Number(form.value.current_stock) < 0)) {
    fieldErrors.value.current_stock = 'Enter valid stock quantity.'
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
    if (!editingItemId.value) fd.append('current_stock', String(Number(form.value.current_stock)))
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
    bannerMessage.value = `Archived "${name}".`
  } catch (err) {
    deleteModalError.value = err?.response?.data?.message || 'Unable to delete item.'
  } finally {
    isDeleting.value = false
  }
}

const markBroken = (item) => {
  brokenImages.value = { ...brokenImages.value, [item.id]: item.image_url }
}
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory flex flex-col">
    <AdminHeader />

    <main class="flex-1 max-w-[1440px] w-full mx-auto px-6 sm:px-10 lg:px-16 py-8 sm:py-10 space-y-10">
      <!-- Top Bar -->
      <div class="space-y-5 border-b border-white/15">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p class="text-[10px] font-sans uppercase tracking-[0.28em] text-white/70">Culinary Catalog</p>
            <h1 class="font-bacasime text-3xl sm:text-4xl tracking-[0.06em] text-white leading-none mt-2">
              The Menu
            </h1>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <div class="w-48">
              <LuxSelect
                v-model="stockSortOrder"
                :options="stockSortOptions"
                trigger-class="rounded-sm bg-white/[0.04] border-white/25 py-2.5 px-3 font-sans text-[11px] uppercase tracking-[0.14em]"
              />
            </div>

            <button
              v-if="role === 'admin'"
              @click="openAddModal"
              class="px-5 py-2.5 rounded-sm bg-white text-obsidian-950 font-sans text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-200 active:scale-[0.98] inline-flex items-center gap-2 transition-all shadow-sm"
            >
              <Plus class="w-3.5 h-3.5" />
              <span>Add Item</span>
            </button>
          </div>
        </div>

        <nav :class="{ 'skeleton-layout': isLoading }" class="flex flex-wrap items-center gap-6 -mb-px font-sans text-[11px] uppercase tracking-[0.2em]">
          <button
            @click="selectedCategoryFilter = 'all'"
            class="pb-3.5 border-b-2 transition-colors whitespace-nowrap"
            :class="selectedCategoryFilter === 'all'
              ? 'border-white text-white font-semibold'
              : 'border-transparent text-white/60 hover:text-white'"
          >
            All
          </button>
          <button
            v-for="cat in isLoading ? menuGroups : categories"
            :inert="isLoading"
            :key="cat.id"
            @click="selectedCategoryFilter = cat.id"
            class="pb-3.5 border-b-2 transition-colors whitespace-nowrap"
            :class="Number(selectedCategoryFilter) === Number(cat.id)
              ? 'border-white text-white font-semibold'
              : 'border-transparent text-white/60 hover:text-white'"
          >
            <span data-skeleton-text>{{ cat.name }}</span>
          </button>
        </nav>
      </div>

      <div role="alert" v-if="loadError || availabilityError" class="p-4 rounded-sm bg-rose-950/60 border border-rose-400/40 text-rose-100 text-xs">
        {{ availabilityError || loadError }}
      </div>
      <div v-if="bannerMessage" class="p-4 rounded-sm bg-emerald-950/60 border border-emerald-400/40 text-emerald-100 text-xs flex items-center justify-between">
        <span>{{ bannerMessage }}</span>
        <button @click="bannerMessage = ''" class="text-emerald-200 hover:text-white"><X class="w-4 h-4" /></button>
      </div>

      <p v-if="isLoading" role="status" class="sr-only">Loading menu</p>

      <!-- Empty State -->
      <div v-if="!isLoading && menuSections.length === 0" class="py-20 px-6 rounded-sm flex flex-col items-center justify-center gap-3.5 text-center bg-white/[0.03] border border-white/15">
        <UtensilsCrossed class="w-7 h-7 text-white/45" />
        <span class="font-sans uppercase tracking-[0.22em] text-[10px] text-white/70">No dishes found in this category</span>
      </div>

      <!-- Editorial Menu Grid (Grouped by Category in All) -->
      <div v-else :class="{ 'skeleton-layout': isLoading }" :inert="isLoading" class="space-y-12">
        <section v-for="section in isLoading ? menuGroups : menuSections" :key="section.id" class="space-y-5">
          <div v-if="section.name" class="flex items-end justify-between gap-5 pb-3 border-b border-white/20">
            <div class="flex items-baseline gap-3.5 min-w-0">
              <h2 class="font-bacasime text-2xl sm:text-3xl tracking-[0.12em] text-white uppercase leading-none">
                <span data-skeleton-text>{{ section.name }}</span>
              </h2>
              <span class="text-[11px] font-mono text-white/65">
                <span data-skeleton-text>{{ section.totalCount }} {{ section.totalCount === 1 ? 'item' : 'items' }}</span>
              </span>
            </div>

            <button
              v-if="section.totalCount > CATEGORY_PREVIEW_LIMIT"
              type="button"
              @click="openCategoryTab(section.id)"
              class="px-3.5 py-1.5 rounded-sm border border-white/25 bg-white/[0.04] font-sans text-[10px] uppercase tracking-[0.2em] text-white hover:bg-white hover:text-obsidian-950 inline-flex items-center gap-1.5 flex-shrink-0 transition-colors"
            >
              <span>View All (+{{ section.totalCount - CATEGORY_PREVIEW_LIMIT }}) →</span>
            </button>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div
              v-for="item in section.items"
              :key="item.id"
              class="p-4 sm:p-5 rounded-sm bg-white/[0.04] border border-white/15 flex items-center justify-between gap-4 hover:border-white/35 hover:bg-white/[0.07] transition-colors"
            >
              <div class="flex items-center gap-4 sm:gap-5 min-w-0">
                <div class="w-24 h-24 sm:w-28 sm:h-28 rounded-sm bg-obsidian-900 border border-white/20 overflow-hidden flex-shrink-0 flex items-center justify-center">
                  <DishPhoto :key="item.image_url" icon-class="w-6 h-6 text-white/35"
                    v-if="item.image_url && brokenImages[item.id] !== item.image_url"
                    :src="item.image_url"
                    :alt="item.name"
                    loading="lazy"
                    decoding="async"
                    @error="markBroken(item)"
                    class="w-full h-full object-cover"
                  />
                  <UtensilsCrossed v-else :class="{ 'cutlery-loading': isLoading }" class="w-6 h-6 text-white/35" />
                </div>

                <div class="min-w-0 space-y-2">
                  <div class="font-alegreya text-[18px] sm:text-[19px] text-white truncate leading-snug">
                    <span data-skeleton-text>{{ item.name }}</span>
                  </div>
                  <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono">
                    <span class="text-white font-semibold text-sm sm:text-[15px]"><span data-skeleton-text>₱{{ Number(item.price).toLocaleString() }}</span></span>
                    <span class="text-white/45 text-xs">·</span>
                    <span class="text-white/75 text-xs"><span data-skeleton-text>{{ item.category }}</span></span>
                  </div>
                  <div class="flex flex-wrap items-center gap-2 font-sans pt-0.5">
                    <span data-skeleton-box
                      class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] leading-none font-medium tracking-[0.04em] border"
                      :class="item.is_available && item.in_stock !== false
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                        : !item.is_available
                          ? 'bg-white/[0.06] border-white/20 text-white/75'
                          : 'bg-rose-500/25 border-rose-400/60 text-rose-100'"
                    >
                      <span
                        class="w-1.5 h-1.5 rounded-full flex-shrink-0"
                        :class="item.is_available && item.in_stock !== false
                          ? 'bg-emerald-400'
                          : !item.is_available
                            ? 'bg-white/55'
                            : 'bg-rose-400'"
                      ></span>
                      <span>{{ !item.is_available ? 'Hidden' : item.in_stock === false ? 'Out of Stock' : 'Available' }}</span>
                    </span>
                    <span data-skeleton-box
                      v-if="item.stock_remaining !== null && item.stock_remaining !== undefined"
                      class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] leading-none tabular-nums border font-sans bg-white/[0.08] border-white/25 text-white"
                    >
                      <span class="uppercase tracking-[0.08em] text-white/75 leading-none">Qty</span>
                      <span class="font-semibold leading-none">{{ item.stock_remaining }}</span>
                    </span>
                  </div>
                </div>
              </div>

              <button data-skeleton-box
                :disabled="role !== 'admin' && (item.is_archived || updatingDish !== null)"
                @click="role === 'admin' ? openEditModal(item) : toggleDish(item)"
                class="px-3.5 py-2 rounded-sm border border-white/25 bg-white/[0.04] text-white font-sans text-[10px] uppercase tracking-[0.2em] hover:bg-white hover:text-obsidian-950 hover:border-white disabled:opacity-40 inline-flex items-center gap-1.5 flex-shrink-0 transition-colors"
                :aria-busy="updatingDish === item.id"
              >
                <Loader2 v-if="updatingDish === item.id" class="w-3 h-3 animate-spin" />
                <Pencil v-else class="w-3 h-3" />
                <span>{{ updatingDish === item.id ? 'Updating...' : (role === 'admin' ? 'Edit' : item.is_archived ? 'Archived' : (item.is_available ? 'Mark unavailable' : 'Mark available')) }}</span>
              </button>
            </div>
          </div>
        </section>

        <!-- Pagination (shown inside a specific category when exceeding 12 items) -->
        <div v-if="selectedCategoryFilter !== 'all' && totalPages > 1" class="pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <span class="text-white/75">
            Page {{ currentPage }} of {{ totalPages }} ({{ filteredMenuItems.length }} items)
          </span>
          <div class="flex items-center gap-1.5">
            <button
              @click="goToPage(currentPage - 1)"
              :disabled="currentPage === 1"
              class="px-3.5 py-1.5 rounded-sm border border-white/20 bg-white/[0.04] font-sans text-[10px] uppercase tracking-[0.18em] text-white/85 hover:text-white hover:border-white/50 disabled:opacity-35 transition-colors"
            >
              Prev
            </button>
            <button
              v-for="page in totalPages"
              :key="page"
              @click="goToPage(page)"
              class="w-8 h-8 rounded-sm border transition-colors"
              :class="page === currentPage
                ? 'bg-white text-obsidian-950 border-white font-semibold'
                : 'bg-white/[0.04] border-white/20 text-white/80 hover:text-white hover:border-white/50'"
            >
              {{ page }}
            </button>
            <button
              @click="goToPage(currentPage + 1)"
              :disabled="currentPage === totalPages"
              class="px-3.5 py-1.5 rounded-sm border border-white/20 bg-white/[0.04] font-sans text-[10px] uppercase tracking-[0.18em] text-white/85 hover:text-white hover:border-white/50 disabled:opacity-35 transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </main>

    <!-- Add / Edit Dish Modal -->
    <div
      v-if="isDishModalOpen" role="dialog" aria-modal="true" aria-label="Menu item"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/85 backdrop-blur-sm"
      @click.self="closeModal"
    >
      <div ref="dishModalRef" class="w-full max-w-xl rounded-sm bg-obsidian-900 border border-white/20 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-300/75 to-transparent flex-shrink-0"></div>

        <div class="px-6 sm:px-7 py-4 border-b border-white/15 flex items-center justify-between gap-4 flex-shrink-0">
          <h2 class="font-bacasime text-xl sm:text-[1.45rem] tracking-[0.08em] text-white leading-none">
            {{ editingItemId ? 'Edit Menu Item' : 'Add Menu Item' }}
          </h2>
          <button aria-label="Close" @click="closeModal" class="text-white/60 hover:text-white p-1 -mr-1 transition-colors">
            <X class="w-4 h-4" />
          </button>
        </div>

        <form @submit.prevent="handleSaveDish" novalidate class="p-6 sm:p-7 space-y-4 text-sm overflow-y-auto">
          <!-- Photo Preview + Upload Trigger -->
          <div class="p-3.5 rounded-sm bg-white/[0.03] border border-white/15 flex items-center gap-4" :data-error="Boolean(fieldErrors.image)">
            <div
              class="w-20 h-20 sm:w-24 sm:h-24 rounded-sm bg-obsidian-950 border overflow-hidden flex-shrink-0 flex items-center justify-center"
              :class="fieldErrors.image ? 'border-rose-500' : 'border-white/20'"
            >
              <DishPhoto :key="form.previewUrl" icon-class="w-6 h-6 text-white/30" v-if="form.previewUrl" :src="form.previewUrl" alt="Preview" class="w-full h-full object-cover" />
              <UtensilsCrossed v-else class="w-6 h-6 text-white/30" />
            </div>
            <div class="space-y-1.5 flex-1">
              <label
                :aria-busy="isPreparingImage"
                class="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm border font-sans text-[10px] font-semibold uppercase tracking-[0.18em] transition-colors"
                :class="[
                  fieldErrors.image ? 'border-rose-500 text-rose-200 hover:bg-rose-500/15' : 'border-white/30 bg-white/[0.05] text-white hover:bg-white hover:text-obsidian-950 hover:border-white',
                  isPreparingImage ? 'opacity-60 pointer-events-none' : ''
                ]"
              >
                <Loader2 v-if="isPreparingImage" class="w-3.5 h-3.5 animate-spin" />
                <Upload v-else class="w-3.5 h-3.5" />
                <span>{{ isPreparingImage ? 'Preparing photo...' : (form.previewUrl ? 'Change Photo' : 'Upload Photo') }}</span>
                <input ref="fileInputRef" type="file" accept="image/*,.avif,.webp,.jpg,.jpeg,.png" :disabled="isPreparingImage" class="hidden" @change="handleFilePick" />
              </label>
              <p v-if="fieldErrors.image" class="text-[11px] text-rose-400">{{ fieldErrors.image }}</p>
              <p v-else class="text-[11px] text-white/65 leading-relaxed">JPG, PNG, WebP, or AVIF (automatically optimized before upload).</p>
            </div>
          </div>

          <!-- Name -->
          <div :data-error="Boolean(fieldErrors.name)">
            <label class="block text-[10px] font-sans uppercase tracking-[0.2em] text-white/75 mb-1.5">Item Name</label>
            <input
              v-model="form.name"
              type="text"
              @input="clearFieldError('name')"
              placeholder="e.g. 45-Day Dry-Aged Tomahawk (1.2kg)"
              class="w-full rounded-sm bg-obsidian-950/90 border px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:outline-none transition-colors"
              :class="fieldErrors.name ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
            />
            <p v-if="fieldErrors.name" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.name }}</p>
          </div>

          <!-- Category & Price -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div :data-error="Boolean(fieldErrors.category_id)">
              <label class="block text-[10px] font-sans uppercase tracking-[0.2em] text-white/75 mb-1.5">Category</label>
              <LuxSelect
                v-model="form.category_id"
                :options="categoryOptions"
                :error="Boolean(fieldErrors.category_id)"
                trigger-class="rounded-sm !px-3.5 !py-2.5 text-sm"
                @change="handleCategorySelect"
              />
              <p v-if="fieldErrors.category_id" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.category_id }}</p>
            </div>
            <div :data-error="Boolean(fieldErrors.price)">
              <label class="block text-[10px] font-sans uppercase tracking-[0.2em] text-white/75 mb-1.5">Price (PHP)</label>
              <input
                v-model="form.price"
                type="number"
                step="0.01"
                min="0"
                @input="clearFieldError('price')"
                class="w-full rounded-sm bg-obsidian-950/90 border px-3.5 py-2.5 text-sm text-white font-mono focus:outline-none transition-colors"
                :class="fieldErrors.price ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
              />
              <p v-if="fieldErrors.price" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.price }}</p>
            </div>
          </div>

          <!-- Linked Inventory Setup (Auto-synced on add & edit) -->
          <div v-if="!editingItemId" class="space-y-2">
            <div :data-error="Boolean(fieldErrors.current_stock)">
              <label class="block text-[10px] font-sans uppercase tracking-[0.2em] text-white/75 mb-1.5">Opening Quantity</label>
              <input
                v-model="form.current_stock"
                type="number"
                step="1"
                min="0"
                @input="clearFieldError('current_stock')"
                class="w-full rounded-sm bg-obsidian-950/90 border px-3.5 py-2.5 text-sm text-white font-mono focus:outline-none transition-colors"
                :class="fieldErrors.current_stock ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
              />
            </div>
            <p v-if="fieldErrors.current_stock" class="text-[11px] text-rose-400">
              {{ fieldErrors.current_stock }}
            </p>
          </div>

          <!-- Description -->
          <div :data-error="Boolean(fieldErrors.description)">
            <label class="block text-[10px] font-sans uppercase tracking-[0.2em] text-white/75 mb-1.5">Description</label>
            <textarea
              v-model="form.description"
              rows="3"
              @input="clearFieldError('description')"
              class="w-full rounded-sm bg-obsidian-950/90 border px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder:text-white/35 focus:outline-none transition-colors"
              :class="fieldErrors.description ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
            ></textarea>
            <p v-if="fieldErrors.description" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.description }}</p>
          </div>

          <!-- Availability -->
          <div class="pt-0.5">
            <LuxCheckbox
              v-model="form.is_available"
              label="Available on public menu"
              class="[&>span:first-child]:rounded-sm [&>span:last-child]:text-[13px] [&>span:last-child]:text-white/90"
            />
          </div>

          <p v-if="modalError" role="alert" :data-error="true" class="p-3.5 rounded-sm bg-rose-950/60 border border-rose-400/45 text-rose-100 text-xs">
            {{ modalError }}
          </p>

          <!-- Modal Footer Actions -->
          <div class="pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
            <div v-if="editingItemId">
              <button
                @click="openDeleteConfirmModal"
                type="button"
                :disabled="isSaving || isDeleting"
                class="px-3.5 py-2 rounded-sm border border-rose-400/45 bg-rose-500/10 text-rose-200 font-sans text-[10px] uppercase tracking-[0.18em] hover:bg-rose-500/20 hover:border-rose-400 inline-flex items-center gap-1.5 transition-colors"
              >
                <Trash2 class="w-3.5 h-3.5" />
                <span>Archive</span>
              </button>
            </div>
            <div v-else></div>

            <div class="flex items-center gap-2.5">
              <button aria-label="Close" @click="closeModal" type="button" :disabled="isSaving || isDeleting" class="px-4 py-2 rounded-sm font-sans text-[10px] uppercase tracking-[0.18em] text-white/70 hover:text-white transition-colors">
                Cancel
              </button>
              <button
                type="submit"
                :disabled="isSaving || isDeleting || isPreparingImage"
                class="px-5 py-2.5 rounded-sm bg-white text-obsidian-950 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] hover:bg-brass-200 active:scale-[0.98] inline-flex items-center gap-1.5 disabled:opacity-50 transition-all"
                :aria-busy="isSaving"
              >
                <Loader2 v-if="isSaving" class="w-3.5 h-3.5 animate-spin" />
                <span>{{ isSaving ? (editingItemId ? 'Saving changes...' : 'Adding item...') : (editingItemId ? 'Save Changes' : 'Add Item') }}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>

    <!-- Type-to-Confirm Dish Deletion Pop-Up -->
    <div
      v-if="isDeleteModalOpen && deletingItemTarget" role="dialog" aria-modal="true" aria-label="Archive menu item"
      class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-obsidian-950/90"
      @click.self="closeDeleteModal"
    >
      <div class="w-full max-w-md bg-obsidian-900 border border-rose-500/45 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div class="h-px w-full bg-gradient-to-r from-transparent via-rose-500/75 to-transparent flex-shrink-0"></div>

        <div class="px-6 py-4 border-b border-ivory/10 flex items-center justify-between flex-shrink-0">
          <div class="flex items-center gap-2.5 text-rose-300">
            <AlertTriangle class="w-4 h-4 flex-shrink-0" />
            <h3 class="font-bacasime text-lg tracking-[0.14em] uppercase">Confirm Archival</h3>
          </div>
          <button aria-label="Close" type="button" @click="closeDeleteModal" class="text-ivory/55 hover:text-ivory p-1 transition-colors">
            <X class="w-4 h-4" />
          </button>
        </div>

        <form @submit.prevent="handleDeleteDish" class="p-6 space-y-4 text-xs overflow-y-auto">
          <p class="text-ivory/65 leading-relaxed">
            To archive <span class="text-ivory font-semibold">{{ deletingItemTarget.name }}</span> while retaining its inventory and history, type <span class="font-mono text-rose-300 font-semibold">confirm</span> below:
          </p>

          <div>
            <input
              v-model="deleteConfirmName"
              type="text"
              autocomplete="off"
              @input="deleteModalError = ''"
              placeholder="confirm"
              class="w-full bg-obsidian-950 border px-3 py-2 text-base sm:text-xs font-mono text-ivory placeholder:text-ivory/35 focus:outline-none transition-colors"
              :class="deleteConfirmName && !deleteNameMatches
                ? 'border-rose-500/60 focus:border-rose-400'
                : deleteNameMatches
                  ? 'border-emerald-500/70 focus:border-emerald-400'
                  : 'border-ivory/20 focus:border-ivory/70'"
            />
          </div>

          <p v-if="deleteModalError" role="alert" class="p-3 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs">
            {{ deleteModalError }}
          </p>

          <div class="pt-3 border-t border-ivory/10 flex items-center justify-end gap-2.5">
            <button aria-label="Close"
              type="button"
              @click="closeDeleteModal"
              :disabled="isDeleting"
              class="px-4 py-2 font-sans text-[10px] uppercase tracking-[0.2em] text-ivory/60 hover:text-ivory disabled:opacity-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              :disabled="!deleteNameMatches || isDeleting"
              class="px-4 py-2.5 bg-rose-600 text-ivory font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:bg-rose-500 inline-flex items-center gap-1.5 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
              :aria-busy="isDeleting"
            >
              <Loader2 v-if="isDeleting" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ isDeleting ? 'Archiving dish...' : 'Archive Dish' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
