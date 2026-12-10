<script setup>
import DishPhoto from '../../components/ui/DishPhoto.vue'
import SkeletonBlock from '../../components/ui/SkeletonBlock.vue'
import FormFieldMessage from '../../components/ui/FormFieldMessage.vue'
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { Plus, Pencil, Trash2, UtensilsCrossed, Upload, X, AlertTriangle, AlertCircle, Loader2 } from 'lucide-vue-next'
import api from '../../composables/useApi'
import { useAuth } from '../../composables/useAuth'
import { useAdminData } from '../../composables/useAdminData'
import { usePublicData } from '../../composables/usePublicData'
import { prepareImageForUpload } from '../../utils/imageUpload'
import { scrollToFirstError } from '../../utils/formScroll'
import { useFormValidation } from '../../composables/useFormValidation'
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
const deleteModalRef = ref(null)
const isSaving = ref(false)
const modalError = ref('')
const {
  fieldErrors,
  clearFieldError,
  setFieldError,
  onFieldBlur,
  onFieldInput,
  validateAll,
  applyServerErrors,
  resetValidation,
} = useFormValidation()
const isDeleteModalOpen = ref(false)
const deleteConfirmName = ref('')
const deleteConfirmTouched = ref(false)
const deleteConfirmError = ref('')
const deleteModalError = ref('')
const deletingItemTarget = ref(null)
const isDeleting = ref(false)

const deleteNameMatches = computed(() => {
  return deleteConfirmName.value.trim().toLowerCase() === 'confirm'
})

const validateDeleteConfirm = () => {
  if (!deleteConfirmName.value.trim()) return 'Type "confirm" below to archive this dish.'
  if (!deleteNameMatches.value) return 'Word does not match. Type "confirm" exactly to proceed.'
  return ''
}

const handleDeleteConfirmBlur = () => {
  deleteConfirmTouched.value = true
  deleteConfirmError.value = validateDeleteConfirm()
}

const handleDeleteConfirmInput = () => {
  deleteModalError.value = ''
  if (deleteConfirmTouched.value || deleteConfirmError.value) {
    deleteConfirmError.value = validateDeleteConfirm()
  }
}

const dishValidators = computed(() => ({
  name: () => (!String(form.value.name || '').trim() ? 'Enter a dish name.' : ''),
  category_id: () => (!form.value.category_id ? 'Select a menu category.' : ''),
  price: () => {
    if (form.value.price === '' || form.value.price === null) return 'Enter a price in PHP.'
    if (Number.isNaN(Number(form.value.price)) || Number(form.value.price) < 0) return 'Enter a valid price of 0 or more.'
    return ''
  },
  ...(editingItemId.value ? {} : {
    current_stock: () => {
      if (form.value.current_stock === '' || form.value.current_stock === null) return 'Enter the opening stock quantity.'
      if (!Number.isInteger(Number(form.value.current_stock)) || Number(form.value.current_stock) < 0) {
        return 'Enter a whole number of 0 or more.'
      }
      return ''
    },
  }),
  description: () => (!String(form.value.description || '').trim() ? 'Enter a short description for guests.' : ''),
}))

const categoryOptions = computed(() => {
  return categories.value.map(c => ({ value: c.id, label: c.name }))
})

const scrollModalError = async () => {
  await nextTick()
  scrollToFirstError(dishModalRef.value)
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
  resetValidation()
  isDishModalOpen.value = true
}

const handleCategorySelect = () => {
  onFieldInput('category_id', dishValidators.value.category_id)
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
  resetValidation()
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
  deleteConfirmTouched.value = false
  deleteConfirmError.value = ''
  deleteModalError.value = ''
  isDeleteModalOpen.value = true
}

const closeDeleteModal = () => {
  if (isDeleting.value) return
  isDeleteModalOpen.value = false
  deleteConfirmName.value = ''
  deleteConfirmTouched.value = false
  deleteConfirmError.value = ''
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
    setFieldError('image', err.message)
  } finally {
    isPreparingImage.value = false
  }
}

const handleSaveDish = async () => {
  modalError.value = ''
  if (!validateAll(dishValidators.value)) {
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
    const { formError } = applyServerErrors(
      err,
      'Unable to save menu item right now. Please try again.',
      ['name', 'category_id', 'price', 'current_stock', 'description', 'image'],
    )
    if (formError) modalError.value = formError
    await scrollModalError()
  } finally {
    isSaving.value = false
  }
}

const handleDeleteDish = async () => {
  if (!deletingItemTarget.value) return
  deleteModalError.value = ''
  deleteConfirmTouched.value = true
  deleteConfirmError.value = validateDeleteConfirm()
  if (deleteConfirmError.value) {
    await nextTick()
    scrollToFirstError(deleteModalRef.value)
    return
  }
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

    <main class="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-10 lg:px-16 py-6 sm:py-10 space-y-8 sm:space-y-10">
      <!-- Top Bar -->
      <div class="space-y-5 border-b border-white/15">
        <div class="flex flex-col sm:flex-row sm:flex-wrap sm:items-end justify-between gap-4">
          <div>
            <p class="text-[10px] font-sans uppercase tracking-[0.28em] text-white/70">Culinary Catalog</p>
            <h1 class="font-bacasime text-3xl sm:text-4xl tracking-[0.06em] text-white leading-none mt-2">
              The Menu
            </h1>
          </div>

          <div class="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
            <div class="w-full sm:w-48">
              <LuxSelect
                v-model="stockSortOrder"
                :options="stockSortOptions"
                trigger-class="rounded-sm bg-white/[0.04] border-white/25 py-2.5 px-3 font-sans text-[11px] uppercase tracking-[0.14em]"
              />
            </div>

            <button
              v-if="role === 'admin'"
              @click="openAddModal"
              class="lux-btn w-full sm:w-auto justify-center min-h-[40px] px-5 py-2.5 rounded-sm bg-white text-obsidian-950 font-sans text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-200 inline-flex items-center gap-2 shadow-sm"
            >
              <Plus class="w-3.5 h-3.5" />
              <span>Add Item</span>
            </button>
          </div>
        </div>

        <nav class="flex items-center gap-5 sm:gap-6 -mb-px overflow-x-auto no-scrollbar flex-nowrap font-sans text-[11px] uppercase tracking-[0.2em]">
          <button
            @click="selectedCategoryFilter = 'all'"
            class="pb-3.5 border-b-2 transition-colors whitespace-nowrap"
            :class="selectedCategoryFilter === 'all'
              ? 'border-white text-white font-semibold'
              : 'border-transparent text-white/60 hover:text-white'"
          >
            All
          </button>
          <template v-if="isLoading">
            <SkeletonBlock v-for="n in 4" :key="`cat-nav-skel-${n}`" class="h-3.5 w-20 mb-3.5" />
          </template>
          <button
            v-else
            v-for="cat in categories"
            :key="cat.id"
            @click="selectedCategoryFilter = cat.id"
            class="pb-3.5 border-b-2 transition-colors whitespace-nowrap"
            :class="Number(selectedCategoryFilter) === Number(cat.id)
              ? 'border-white text-white font-semibold'
              : 'border-transparent text-white/60 hover:text-white'"
          >
            {{ cat.name }}
          </button>
        </nav>
      </div>

      <Transition name="alert-slide">
        <div role="alert" v-if="loadError || availabilityError" class="p-4 rounded-sm bg-rose-950/60 border border-rose-400/40 text-rose-100 text-xs">
          {{ availabilityError || loadError }}
        </div>
      </Transition>
      <Transition name="alert-slide">
        <div v-if="bannerMessage" class="p-4 rounded-sm bg-emerald-950/60 border border-emerald-400/40 text-emerald-100 text-xs flex items-center justify-between">
          <span>{{ bannerMessage }}</span>
          <button @click="bannerMessage = ''" class="text-emerald-200 hover:text-white transition-colors"><X class="w-4 h-4" /></button>
        </div>
      </Transition>

      <!-- Structural Menu Section Skeletons -->
      <div v-if="isLoading" role="status" aria-label="Loading menu" class="space-y-10">
        <div v-for="sec in 2" :key="`menu-sec-skel-${sec}`" class="space-y-5">
          <div class="flex items-end gap-3.5 pb-3 border-b border-white/15">
            <SkeletonBlock class="h-6 w-44" />
            <SkeletonBlock class="h-3.5 w-16" />
          </div>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div v-for="n in 2" :key="`menu-card-skel-${sec}-${n}`" class="p-4 sm:p-5 rounded-sm bg-white/[0.03] border border-white/10 flex items-center justify-between gap-4">
              <div class="flex items-center gap-4 sm:gap-5 flex-1 min-w-0">
                <SkeletonBlock class="w-24 h-24 sm:w-28 sm:h-28 flex-shrink-0" />
                <div class="space-y-2.5 flex-1 min-w-0">
                  <SkeletonBlock class="h-5 w-44" />
                  <SkeletonBlock class="h-3.5 w-28" />
                  <div class="flex items-center gap-2 pt-0.5">
                    <SkeletonBlock class="h-5 w-20" />
                    <SkeletonBlock class="h-5 w-14" />
                  </div>
                </div>
              </div>
              <SkeletonBlock class="h-8 w-16 flex-shrink-0" />
            </div>
          </div>
        </div>
      </div>

      <!-- Empty State -->
      <div v-else-if="menuSections.length === 0" class="py-20 px-6 rounded-sm flex flex-col items-center justify-center gap-3.5 text-center bg-white/[0.03] border border-white/15">
        <UtensilsCrossed class="w-7 h-7 text-white/45" />
        <span class="font-sans uppercase tracking-[0.22em] text-[10px] text-white/70">No dishes found in this category</span>
      </div>

      <!-- Editorial Menu Grid (Grouped by Category in All) -->
      <div v-else class="space-y-12">
        <section v-for="section in menuSections" :key="section.id" class="space-y-5">
          <div v-if="section.name" class="flex items-end justify-between gap-5 pb-3 border-b border-white/20">
            <div class="flex items-baseline gap-3.5 min-w-0">
              <h2 class="font-bacasime text-2xl sm:text-3xl tracking-[0.12em] text-white uppercase leading-none">
                {{ section.name }}
              </h2>
              <span class="text-[11px] font-mono text-white/65">
                {{ section.totalCount }} {{ section.totalCount === 1 ? 'item' : 'items' }}
              </span>
            </div>

            <button
              v-if="section.totalCount > CATEGORY_PREVIEW_LIMIT"
              type="button"
              @click="openCategoryTab(section.id)"
              class="lux-btn px-3.5 py-1.5 rounded-sm border border-white/25 bg-white/[0.04] font-sans text-[10px] uppercase tracking-[0.2em] text-white hover:bg-white hover:text-obsidian-950 inline-flex items-center gap-1.5 flex-shrink-0"
            >
              <span>View All (+{{ section.totalCount - CATEGORY_PREVIEW_LIMIT }}) →</span>
            </button>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div
              v-for="item in section.items"
              :key="item.id"
              class="lux-card-hover p-4 sm:p-5 rounded-sm bg-white/[0.04] border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 hover:bg-white/[0.07]"
            >
              <div class="flex items-start sm:items-center gap-3.5 sm:gap-5 min-w-0">
                <div class="w-20 h-20 sm:w-28 sm:h-28 rounded-sm bg-obsidian-900 border border-white/20 overflow-hidden flex-shrink-0 flex items-center justify-center">
                  <DishPhoto :key="item.image_url" icon-class="w-6 h-6 text-white/35"
                    v-if="item.image_url && brokenImages[item.id] !== item.image_url"
                    :src="item.image_url"
                    :alt="item.name"
                    loading="lazy"
                    decoding="async"
                    @error="markBroken(item)"
                    class="w-full h-full object-cover"
                  />
                  <UtensilsCrossed v-else class="w-6 h-6 text-white/35" />
                </div>

                <div class="min-w-0 flex-1 space-y-2">
                  <div class="font-alegreya text-[17px] sm:text-[19px] text-white line-clamp-2 sm:truncate leading-snug">
                    {{ item.name }}
                  </div>
                  <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono">
                    <span class="text-white font-semibold text-sm sm:text-[15px] tabular-nums">₱{{ Number(item.price).toLocaleString() }}</span>
                    <span class="text-white/45 text-xs">·</span>
                    <span class="text-white/75 text-xs">{{ item.category }}</span>
                  </div>
                  <div class="flex flex-wrap items-center gap-2 font-sans pt-0.5">
                    <span
                      class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none text-[10px] leading-none font-medium uppercase tracking-[0.12em] border"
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
                    <span
                      v-if="item.stock_remaining !== null && item.stock_remaining !== undefined"
                      class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none text-[10px] leading-none tabular-nums border font-mono bg-white/[0.06] border-white/25 text-white"
                    >
                      <span class="uppercase tracking-[0.1em] text-white/70 leading-none">Qty</span>
                      <span class="font-semibold leading-none">{{ item.stock_remaining }}</span>
                    </span>
                  </div>
                </div>
              </div>

              <button
                :disabled="role !== 'admin' && (item.is_archived || updatingDish !== null)"
                @click="role === 'admin' ? openEditModal(item) : toggleDish(item)"
                class="lux-btn w-full sm:w-auto justify-center min-h-[40px] sm:min-h-0 px-3.5 py-2 rounded-sm border border-white/25 bg-white/[0.04] text-white font-sans text-[10px] uppercase tracking-[0.2em] hover:bg-white hover:text-obsidian-950 hover:border-white disabled:opacity-40 inline-flex items-center gap-1.5 flex-shrink-0"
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
    <Transition name="lux-modal">
      <div
        v-if="isDishModalOpen" role="dialog" aria-modal="true" aria-label="Menu item"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/85 backdrop-blur-sm"
        @click.self="closeModal"
      >
        <div ref="dishModalRef" class="lux-modal-panel w-full max-w-xl rounded-sm bg-obsidian-900 border border-white/20 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-300/75 to-transparent flex-shrink-0"></div>

        <div class="px-6 sm:px-7 py-4 border-b border-white/15 flex items-center justify-between gap-4 flex-shrink-0">
          <h2 class="font-bacasime text-xl sm:text-[1.45rem] tracking-[0.08em] text-white leading-none">
            {{ editingItemId ? 'Edit Menu Item' : 'Add Menu Item' }}
          </h2>
          <button type="button" aria-label="Close" @click="closeModal" class="text-white/60 hover:text-white p-1 -mr-1 transition-colors">
            <X class="w-4 h-4" />
          </button>
        </div>

        <form @submit.prevent="handleSaveDish" novalidate class="p-6 sm:p-7 space-y-2 text-sm overflow-y-auto">
          <!-- Photo Preview + Upload Trigger -->
          <div class="p-3.5 rounded-none bg-white/[0.03] border border-white/15 flex items-center gap-4 mb-2" :data-error="Boolean(fieldErrors.image)">
            <div
              class="w-20 h-20 sm:w-24 sm:h-24 rounded-none bg-obsidian-950 border overflow-hidden flex-shrink-0 flex items-center justify-center"
              :class="fieldErrors.image ? 'border-rose-500' : 'border-white/20'"
            >
              <DishPhoto :key="form.previewUrl" icon-class="w-6 h-6 text-white/30" v-if="form.previewUrl" :src="form.previewUrl" alt="Preview" class="w-full h-full object-cover" />
              <UtensilsCrossed v-else class="w-6 h-6 text-white/30" />
            </div>
            <div class="space-y-1 flex-1">
              <label
                :aria-busy="isPreparingImage"
                class="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-none border font-sans text-[10px] font-semibold uppercase tracking-[0.18em] transition-colors"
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
              <FormFieldMessage id="menu-item-image-msg" :error="fieldErrors.image" helper="JPG, PNG, WebP, or AVIF (automatically optimized before upload)." />
            </div>
          </div>

          <!-- Name -->
          <div :data-error="Boolean(fieldErrors.name)">
            <label for="menu-item-name" class="block text-[10px] font-sans uppercase tracking-[0.2em] text-white/75 mb-1.5">Item Name</label>
            <input
              id="menu-item-name"
              v-model="form.name"
              type="text"
              :aria-invalid="Boolean(fieldErrors.name)"
              :aria-describedby="fieldErrors.name ? 'menu-item-name-msg' : undefined"
              @blur="onFieldBlur('name', dishValidators.name)"
              @input="onFieldInput('name', dishValidators.name)"
              placeholder="e.g. 45-Day Dry-Aged Tomahawk (1.2kg)"
              class="w-full rounded-none bg-obsidian-950/90 border px-3.5 py-2.5 text-base sm:text-sm text-white placeholder:text-white/35 focus:outline-none transition-colors"
              :class="fieldErrors.name ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
            />
            <FormFieldMessage id="menu-item-name-msg" :error="fieldErrors.name" />
          </div>

          <!-- Category & Price -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
            <div :data-error="Boolean(fieldErrors.category_id)">
              <label for="menu-item-category" class="block text-[10px] font-sans uppercase tracking-[0.2em] text-white/75 mb-1.5">Category</label>
              <LuxSelect
                id="menu-item-category"
                v-model="form.category_id"
                :options="categoryOptions"
                :error="Boolean(fieldErrors.category_id)"
                :aria-describedby="fieldErrors.category_id ? 'menu-item-category-msg' : undefined"
                trigger-class="rounded-none !px-3.5 !py-2.5 text-base sm:text-sm"
                @blur="onFieldBlur('category_id', dishValidators.category_id)"
                @change="handleCategorySelect"
              />
              <FormFieldMessage id="menu-item-category-msg" :error="fieldErrors.category_id" />
            </div>
            <div :data-error="Boolean(fieldErrors.price)">
              <label for="menu-item-price" class="block text-[10px] font-sans uppercase tracking-[0.2em] text-white/75 mb-1.5">Price (PHP)</label>
              <input
                id="menu-item-price"
                v-model="form.price"
                type="number"
                step="0.01"
                min="0"
                :aria-invalid="Boolean(fieldErrors.price)"
                :aria-describedby="fieldErrors.price ? 'menu-item-price-msg' : undefined"
                @blur="onFieldBlur('price', dishValidators.price)"
                @input="onFieldInput('price', dishValidators.price)"
                class="w-full rounded-none bg-obsidian-950/90 border px-3.5 py-2.5 text-base sm:text-sm text-white font-mono focus:outline-none transition-colors"
                :class="fieldErrors.price ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
              />
              <FormFieldMessage id="menu-item-price-msg" :error="fieldErrors.price" />
            </div>
          </div>

          <!-- Linked Inventory Setup (Auto-synced on add & edit) -->
          <div v-if="!editingItemId" :data-error="Boolean(fieldErrors.current_stock)">
            <label for="menu-item-stock" class="block text-[10px] font-sans uppercase tracking-[0.2em] text-white/75 mb-1.5">Opening Quantity</label>
            <input
              id="menu-item-stock"
              v-model="form.current_stock"
              type="number"
              step="1"
              min="0"
              :aria-invalid="Boolean(fieldErrors.current_stock)"
              :aria-describedby="fieldErrors.current_stock ? 'menu-item-stock-msg' : undefined"
              @blur="onFieldBlur('current_stock', dishValidators.current_stock)"
              @input="onFieldInput('current_stock', dishValidators.current_stock)"
              class="w-full rounded-none bg-obsidian-950/90 border px-3.5 py-2.5 text-base sm:text-sm text-white font-mono focus:outline-none transition-colors"
              :class="fieldErrors.current_stock ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
            />
            <FormFieldMessage id="menu-item-stock-msg" :error="fieldErrors.current_stock" />
          </div>

          <!-- Description -->
          <div :data-error="Boolean(fieldErrors.description)">
            <label for="menu-item-description" class="block text-[10px] font-sans uppercase tracking-[0.2em] text-white/75 mb-1.5">Description</label>
            <textarea
              id="menu-item-description"
              v-model="form.description"
              rows="3"
              :aria-invalid="Boolean(fieldErrors.description)"
              :aria-describedby="fieldErrors.description ? 'menu-item-description-msg' : undefined"
              @blur="onFieldBlur('description', dishValidators.description)"
              @input="onFieldInput('description', dishValidators.description)"
              class="w-full rounded-none bg-obsidian-950/90 border px-3.5 py-2.5 text-base sm:text-sm leading-relaxed text-white placeholder:text-white/35 focus:outline-none transition-colors"
              :class="fieldErrors.description ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
            ></textarea>
            <FormFieldMessage id="menu-item-description-msg" :error="fieldErrors.description" />
          </div>

          <!-- Availability -->
          <div class="pt-0.5 pb-1">
            <LuxCheckbox
              v-model="form.is_available"
              label="Available on public menu"
              class="[&>span:first-child]:rounded-none [&>span:last-child]:text-[13px] [&>span:last-child]:text-white/90"
            />
          </div>

          <Transition name="alert-slide">
            <div v-if="modalError" role="alert" :data-error="true" class="p-3.5 rounded-none bg-rose-950/60 border border-rose-400/45 text-rose-100 text-xs flex items-start gap-2">
              <AlertCircle class="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <span>{{ modalError }}</span>
            </div>
          </Transition>

          <!-- Modal Footer Actions -->
          <div class="pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
            <div v-if="editingItemId">
              <button
                @click="openDeleteConfirmModal"
                type="button"
                :disabled="isSaving || isDeleting"
                class="lux-btn px-3.5 py-2 rounded-sm border border-rose-400/45 bg-rose-500/10 text-rose-200 font-sans text-[10px] uppercase tracking-[0.18em] hover:bg-rose-500/20 hover:border-rose-400 inline-flex items-center gap-1.5"
              >
                <Trash2 class="w-3.5 h-3.5" />
                <span>Archive</span>
              </button>
            </div>
            <div v-else></div>

            <div class="flex items-center gap-2.5">
              <button aria-label="Close" @click="closeModal" type="button" :disabled="isSaving || isDeleting" class="lux-btn px-4 py-2 rounded-sm font-sans text-[10px] uppercase tracking-[0.18em] text-white/70 hover:text-white">
                Cancel
              </button>
              <button
                type="submit"
                :disabled="isSaving || isDeleting || isPreparingImage"
                class="lux-btn px-5 py-2.5 rounded-sm bg-white text-obsidian-950 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] hover:bg-brass-200 inline-flex items-center gap-1.5 disabled:opacity-50"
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
    </Transition>

    <!-- Type-to-Confirm Dish Deletion Pop-Up -->
    <Transition name="lux-modal">
      <div
        v-if="isDeleteModalOpen && deletingItemTarget" role="dialog" aria-modal="true" aria-label="Archive menu item"
        class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-obsidian-950/90 backdrop-blur-sm"
        @click.self="closeDeleteModal"
      >
        <div ref="deleteModalRef" class="lux-modal-panel w-full max-w-md bg-obsidian-900 border border-rose-500/45 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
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

        <form @submit.prevent="handleDeleteDish" novalidate class="p-6 space-y-3 text-xs overflow-y-auto">
          <p class="text-ivory/65 leading-relaxed">
            To archive <span class="text-ivory font-semibold">{{ deletingItemTarget.name }}</span> while retaining its inventory and history, type <span class="font-mono text-rose-300 font-semibold">confirm</span> below:
          </p>

          <div :data-error="Boolean(deleteConfirmError)">
            <label for="archive-confirm-input" class="block text-[10px] font-sans uppercase tracking-[0.2em] text-ivory/65 mb-1.5">
              Confirmation Word
            </label>
            <input
              id="archive-confirm-input"
              v-model="deleteConfirmName"
              type="text"
              autocomplete="off"
              :aria-invalid="Boolean(deleteConfirmError)"
              :aria-describedby="deleteConfirmError ? 'archive-confirm-msg' : undefined"
              @blur="handleDeleteConfirmBlur"
              @input="handleDeleteConfirmInput"
              placeholder="confirm"
              class="w-full bg-obsidian-950 border px-3 py-2 text-base sm:text-xs font-mono text-ivory placeholder:text-ivory/35 focus:outline-none transition-colors"
              :class="deleteConfirmError
                ? 'border-rose-500 focus:border-rose-400'
                : deleteNameMatches
                  ? 'border-emerald-500/70 focus:border-emerald-400'
                  : 'border-ivory/20 focus:border-ivory/70'"
            />
            <FormFieldMessage id="archive-confirm-msg" :error="deleteConfirmError" />
          </div>

          <Transition name="alert-slide">
            <div v-if="deleteModalError" role="alert" class="p-3 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs flex items-start gap-2">
              <AlertCircle class="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <span>{{ deleteModalError }}</span>
            </div>
          </Transition>

          <div class="pt-3 border-t border-ivory/10 flex items-center justify-end gap-2.5">
            <button aria-label="Close"
              type="button"
              @click="closeDeleteModal"
              :disabled="isDeleting"
              class="lux-btn px-4 py-2 font-sans text-[10px] uppercase tracking-[0.2em] text-ivory/60 hover:text-ivory disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              :disabled="isDeleting"
              class="lux-btn px-4 py-2.5 bg-rose-600 text-ivory font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:bg-rose-500 inline-flex items-center gap-1.5 disabled:opacity-35 disabled:cursor-not-allowed"
              :aria-busy="isDeleting"
            >
              <Loader2 v-if="isDeleting" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ isDeleting ? 'Archiving dish...' : 'Archive Dish' }}</span>
            </button>
          </div>
        </form>
      </div>
      </div>
    </Transition>
  </div>
</template>
