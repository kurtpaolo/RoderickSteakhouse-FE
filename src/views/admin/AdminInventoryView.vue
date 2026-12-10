<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { Plus, Minus, X, Package, Loader2, AlertCircle } from 'lucide-vue-next'
import api from '../../composables/useApi'
import { useAuth } from '../../composables/useAuth'
import { useAdminData } from '../../composables/useAdminData'
import { scrollToFirstError } from '../../utils/formScroll'
import AdminHeader from '../../components/admin/AdminHeader.vue'
import LuxSelect from '../../components/ui/LuxSelect.vue'
import SkeletonBlock from '../../components/ui/SkeletonBlock.vue'
import FormFieldMessage from '../../components/ui/FormFieldMessage.vue'


const stockSortOptions = [
  { value: 'lowest', label: 'Stock: Lowest First' },
  { value: 'highest', label: 'Stock: Highest First' },
  { value: 'default', label: 'Sort: Default' },
]

const router = useRouter()
const { logout, role } = useAuth()
const { categories, inventory, isLoading, loadError, loadOverview, clearAdminData } = useAdminData()

const selectedCategoryFilter = ref('all')
const stockSortOrder = ref('lowest')

const normalizeCategory = (name) => (name || '').trim().toLowerCase()

const inventoryCategories = computed(() => {
  const presentMap = new Map()
  for (const item of inventory.value) {
    const raw = (item.category || '').trim()
    const key = normalizeCategory(raw)
    if (key && !presentMap.has(key)) {
      presentMap.set(key, raw)
    }
  }

  const ordered = []
  for (const cat of categories.value) {
    const key = normalizeCategory(cat?.name)
    if (key && presentMap.has(key)) {
      ordered.push({ id: cat.id, name: cat.name, key })
      presentMap.delete(key)
    }
  }

  const remaining = Array.from(presentMap.entries())
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([key, name]) => ({ id: key, name, key }))

  return [...ordered, ...remaining]
})

const sortItems = (list) => {
  const copy = [...list]
  if (stockSortOrder.value === 'lowest') {
    copy.sort((a, b) => Number(a.current_stock) - Number(b.current_stock) || a.item_name.localeCompare(b.item_name))
  } else if (stockSortOrder.value === 'highest') {
    copy.sort((a, b) => Number(b.current_stock) - Number(a.current_stock) || a.item_name.localeCompare(b.item_name))
  }
  return copy
}

const displayedInventory = computed(() => {
  const list = selectedCategoryFilter.value === 'all'
    ? inventory.value
    : inventory.value.filter(i => normalizeCategory(i.category) === selectedCategoryFilter.value)
  return sortItems(list)
})

const inventorySections = computed(() => {
  if (selectedCategoryFilter.value !== 'all') {
    if (displayedInventory.value.length === 0) return []
    const matchedCat = inventoryCategories.value.find(c => c.key === selectedCategoryFilter.value)
    return [{
      key: selectedCategoryFilter.value,
      name: matchedCat?.name || selectedCategoryFilter.value,
      items: displayedInventory.value,
      totalCount: displayedInventory.value.length,
    }]
  }

  const grouped = new Map()
  for (const cat of inventoryCategories.value) {
    grouped.set(cat.key, {
      key: cat.key,
      name: cat.name,
      items: [],
    })
  }

  for (const item of inventory.value) {
    const raw = (item.category || '').trim()
    const key = normalizeCategory(raw) || 'uncategorized'
    if (!grouped.has(key)) {
      grouped.set(key, {
        key,
        name: raw || 'Other',
        items: [],
      })
    }
    grouped.get(key).items.push(item)
  }

  return Array.from(grouped.values())
    .filter(sec => sec.items.length > 0)
    .map(sec => ({
      ...sec,
      items: sortItems(sec.items),
      totalCount: sec.items.length,
    }))
})

const lowStockCount = computed(() => inventory.value.filter(i => i.is_low_stock || Number(i.current_stock) <= 0).length)
const bannerMessage = ref('')
const actionError = ref('')

const correctionItem = ref(null)
const correctionModalRef = ref(null)
const movementType = ref('adjustment')
const correctionQuantity = ref(0)
const quantityTouched = ref(false)
const quantityError = ref('')
const movementError = ref('')
const correctionBusy = ref(false)

const validateCorrectionQuantity = () => {
  const raw = correctionQuantity.value
  const quantity = Number(raw)
  const minVal = movementType.value === 'adjustment' ? 0 : 1
  if (raw === '' || raw === null || raw === undefined) {
    return minVal === 0 ? 'Enter a whole quantity of 0 or more.' : 'Enter a whole quantity of at least 1.'
  }
  if (!Number.isInteger(quantity) || quantity < minVal) {
    return minVal === 0 ? 'Enter a whole number of 0 or more.' : 'Enter a whole number of at least 1.'
  }
  if (movementType.value === 'stock_out' && correctionItem.value && quantity > Number(correctionItem.value.current_stock)) {
    return `Cannot remove more than ${correctionItem.value.current_stock} available in stock.`
  }
  return ''
}

const handleQuantityBlur = () => {
  quantityTouched.value = true
  quantityError.value = validateCorrectionQuantity()
}

const handleQuantityInput = () => {
  movementError.value = ''
  if (quantityTouched.value || quantityError.value) {
    quantityError.value = validateCorrectionQuantity()
  }
}

const openMovement = (item, type) => {
  correctionItem.value = { ...item }
  movementType.value = type
  correctionQuantity.value = type === 'adjustment' ? Number(item.current_stock) : 1
  quantityTouched.value = false
  quantityError.value = ''
  movementError.value = ''
  actionError.value = ''
}

const correctQuantity = async () => {
  if (!correctionItem.value || correctionBusy.value) return
  quantityTouched.value = true
  quantityError.value = validateCorrectionQuantity()
  if (quantityError.value) {
    await nextTick()
    scrollToFirstError(correctionModalRef.value)
    return
  }
  const quantity = Number(correctionQuantity.value)
  correctionBusy.value = true
  movementError.value = ''
  try {
    await api.post('/admin/inventory/transactions', {
      inventory_item_id: correctionItem.value.id, transaction_type: movementType.value,
      quantity, ...(movementType.value === 'adjustment' ? { expected_quantity: Number(correctionItem.value.current_stock) } : {}),
    })
    correctionItem.value = null
    await loadOverview(true)
  } catch (err) {
    const serverQtyErr = err?.response?.data?.errors?.quantity?.[0]
    if (serverQtyErr) {
      quantityError.value = serverQtyErr
    } else {
      movementError.value = err?.response?.data?.message || 'Unable to update quantity. Try again.'
    }
    await nextTick()
    scrollToFirstError(correctionModalRef.value)
  } finally {
    correctionBusy.value = false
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

</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory flex flex-col">
    <AdminHeader />

    <main class="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-10 lg:px-16 py-6 sm:py-10 space-y-8 sm:space-y-10">
      <!-- Top Bar -->
      <div class="space-y-5 border-b border-white/15">
        <div class="flex flex-col sm:flex-row sm:flex-wrap sm:items-end justify-between gap-4">
          <div>
            <p class="text-[10px] font-sans uppercase tracking-[0.28em] text-white/70">Stock Control</p>
            <h1 class="font-bacasime text-3xl sm:text-4xl tracking-[0.06em] text-white leading-none mt-2">
              Inventory
            </h1>
          </div>

          <div class="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-5">
            <div v-if="isLoading" class="flex items-center gap-3">
              <SkeletonBlock class="h-3.5 w-20" />
            </div>
            <div v-else-if="inventory.length > 0" class="flex items-center gap-3 text-xs font-mono text-white/70">
              <span class="tabular-nums">{{ inventory.length }} tracked</span>
              <span v-if="lowStockCount > 0" class="inline-flex items-center gap-1.5 text-rose-200 tabular-nums">
                <span class="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
                <span>{{ lowStockCount }} low</span>
              </span>
            </div>

            <div class="w-full sm:w-48">
              <LuxSelect
                v-model="stockSortOrder"
                :options="stockSortOptions"
                trigger-class="rounded-sm bg-white/[0.04] border-white/25 py-2 px-3 font-sans text-[11px] uppercase tracking-[0.14em]"
              />
            </div>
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
            <SkeletonBlock v-for="n in 4" :key="`inv-cat-skel-${n}`" class="h-3.5 w-20 mb-3.5" />
          </template>
          <button
            v-else
            v-for="cat in inventoryCategories"
            :key="cat.key || cat.id"
            @click="selectedCategoryFilter = cat.key"
            class="pb-3.5 border-b-2 transition-colors whitespace-nowrap"
            :class="selectedCategoryFilter === cat.key
              ? 'border-white text-white font-semibold'
              : 'border-transparent text-white/60 hover:text-white'"
          >
            {{ cat.name }}
          </button>
        </nav>
      </div>

      <Transition name="alert-slide">
        <div v-if="loadError || actionError" role="alert" class="p-4 rounded-sm bg-rose-950/60 border border-rose-400/40 text-rose-100 text-xs">
          {{ loadError || actionError }}
        </div>
      </Transition>
      <Transition name="alert-slide">
        <div v-if="bannerMessage" class="p-4 rounded-sm bg-emerald-950/60 border border-emerald-400/40 text-emerald-100 text-xs flex items-center justify-between">
          <span>{{ bannerMessage }}</span>
          <button @click="bannerMessage = ''" class="text-emerald-200 hover:text-white transition-colors"><X class="w-4 h-4" /></button>
        </div>
      </Transition>

      <!-- Structural Inventory Section Skeletons -->
      <div v-if="isLoading" role="status" aria-label="Loading inventory" class="space-y-10">
        <div v-for="sec in 2" :key="`inv-sec-skel-${sec}`" class="space-y-5">
          <div class="flex items-end gap-3.5 pb-3 border-b border-white/15">
            <SkeletonBlock class="h-6 w-40" />
            <SkeletonBlock class="h-3.5 w-16" />
          </div>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            <div v-for="n in 2" :key="`inv-card-skel-${sec}-${n}`" class="px-5 py-4 rounded-sm bg-white/[0.03] border border-white/10 flex items-center justify-between gap-4">
              <div class="space-y-2.5 flex-1 min-w-0">
                <SkeletonBlock class="h-5 w-44" />
                <div class="flex items-center gap-2.5">
                  <SkeletonBlock class="h-5 w-20" />
                  <SkeletonBlock class="h-3 w-20" />
                </div>
              </div>
              <SkeletonBlock class="h-10 w-32 flex-shrink-0" />
            </div>
          </div>
        </div>
      </div>

      <!-- Empty State -->
      <div v-else-if="inventorySections.length === 0" class="py-20 px-6 rounded-sm flex flex-col items-center justify-center gap-3.5 text-center bg-white/[0.03] border border-white/15">
        <Package class="w-7 h-7 text-white/45" />
        <span class="font-sans uppercase tracking-[0.22em] text-[10px] text-white/70">
          {{ inventory.length === 0 ? 'No inventory items logged yet' : 'No stock items in this category' }}
        </span>
      </div>

      <!-- Categorized Inventory Sections -->
      <div v-else class="space-y-12">
        <section v-for="section in inventorySections" :key="section.key" class="space-y-5">
          <div class="flex items-end justify-between gap-5 pb-3 border-b border-white/20">
            <div class="flex items-baseline gap-3.5 min-w-0">
              <h2 class="font-bacasime text-2xl sm:text-3xl tracking-[0.12em] text-white uppercase leading-none">
                {{ section.name }}
              </h2>
              <span class="text-[11px] font-mono text-white/65">
                {{ section.totalCount }} {{ section.totalCount === 1 ? 'item' : 'items' }}
              </span>
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            <div
              v-for="item in section.items"
              :key="item.id"
              class="lux-card-hover px-4 sm:px-5 py-4 rounded-sm bg-white/[0.04] border flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 hover:bg-white/[0.07]"
              :class="Number(item.current_stock) <= 0 || item.is_low_stock
                ? 'border-rose-400/35 hover:border-rose-400/60'
                : 'border-white/15 hover:border-white/30'"
            >
              <!-- Item Name & Clean Status -->
              <div class="min-w-0 space-y-2">
                <h3 class="font-alegreya text-[17px] sm:text-[19px] text-white line-clamp-2 sm:truncate leading-snug">
                  {{ item.item_name }}
                </h3>
                <div class="flex flex-wrap items-center gap-2.5">
                  <span
                    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none text-[10px] leading-none font-medium uppercase tracking-[0.12em] border"
                    :class="Number(item.current_stock) <= 0 || item.is_low_stock
                      ? 'bg-rose-500/25 border-rose-400/60 text-rose-100'
                      : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'"
                  >
                    <span
                      class="w-1.5 h-1.5 rounded-full flex-shrink-0"
                      :class="Number(item.current_stock) <= 0 || item.is_low_stock ? 'bg-rose-400' : 'bg-emerald-400'"
                    ></span>
                    <span>{{ Number(item.current_stock) <= 0 ? 'Out of Stock' : item.is_low_stock ? 'Low Stock' : 'Optimal' }}</span>
                  </span>

                  <span class="text-xs font-sans text-white/65">
                    {{ item.category }}
                  </span>
                </div>
              </div>

              <!-- Minimal Inline Stock Stepper -->
              <div class="inline-flex items-center self-start sm:self-auto rounded-sm border border-white/25 bg-obsidian-950/80 divide-x divide-white/15 flex-shrink-0">
                <button
                  type="button"
                  :disabled="Number(item.current_stock) === 0"
                  :aria-label="`Stock Out for ${item.item_name}`"
                  @click="openMovement(item, 'stock_out')"
                  class="w-9 h-10 inline-flex items-center justify-center text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                >
                  <Minus class="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  :disabled="role !== 'admin'"
                  :aria-label="`Quantity for ${item.item_name}: ${item.current_stock}${role === 'admin' ? ', edit quantity' : ''}`"
                  @click="openMovement(item, 'adjustment')"
                  class="min-w-[3.5rem] h-10 px-3 inline-flex items-center justify-center font-sans text-sm font-semibold tabular-nums transition-colors disabled:cursor-default focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                  :class="[
                    role === 'admin' ? 'hover:bg-white/10 cursor-pointer' : '',
                    Number(item.current_stock) <= 0 || item.is_low_stock ? 'text-rose-200' : 'text-white'
                  ]"
                >
                  {{ item.current_stock }}
                </button>

                <button
                  type="button"
                  :aria-label="`Stock In for ${item.item_name}`"
                  @click="openMovement(item, 'stock_in')"
                  class="w-9 h-10 inline-flex items-center justify-center text-white/80 hover:bg-white hover:text-obsidian-950 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                >
                  <Plus class="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>

    <!-- Quantity Adjustment / Stock Movement Modal -->
    <Transition name="lux-modal">
      <div
        v-if="correctionItem"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quantity-correction-title"
        class="fixed inset-0 z-50 bg-obsidian-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        @keydown.esc="!correctionBusy && (correctionItem = null)"
        @click.self="!correctionBusy && (correctionItem = null)"
      >
        <form ref="correctionModalRef" @submit.prevent="correctQuantity" novalidate class="lux-modal-panel w-full max-w-md max-h-[90dvh] flex flex-col rounded-none bg-obsidian-900 border border-white/20 shadow-2xl overflow-hidden">
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-300/75 to-transparent flex-shrink-0"></div>

        <div class="px-5 sm:px-6 py-4 border-b border-white/15 flex items-center justify-between gap-4 flex-shrink-0">
          <h2 id="quantity-correction-title" class="font-bacasime text-xl tracking-[0.08em] text-white leading-none">
            {{ movementType === 'adjustment' ? 'Adjust Quantity' : movementType === 'stock_in' ? 'Stock In' : 'Stock Out' }}
          </h2>
          <button
            type="button"
            aria-label="Close"
            :disabled="correctionBusy"
            @click="correctionItem = null"
            class="text-white/60 hover:text-white p-1.5 -mr-1.5 disabled:opacity-40 transition-colors"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <div class="p-5 sm:p-6 space-y-4 overflow-y-auto overscroll-contain">
          <div class="flex items-baseline justify-between gap-3">
            <p class="font-alegreya text-lg text-white leading-snug">{{ correctionItem.item_name }}</p>
            <span class="font-mono text-xs text-ivory/55 tabular-nums flex-shrink-0">Current: {{ correctionItem.current_stock }}</span>
          </div>

          <div :data-error="Boolean(quantityError)">
            <label for="inv-correction-qty" class="block text-[10px] font-sans uppercase tracking-[0.2em] text-white/75 mb-2">
              {{ movementType === 'adjustment' ? 'Available quantity' : movementType === 'stock_in' ? 'Quantity to add' : 'Quantity to remove' }}
            </label>
            <input
              id="inv-correction-qty"
              v-model="correctionQuantity"
              type="number"
              :min="movementType === 'adjustment' ? 0 : 1"
              max="2147483647"
              step="1"
              :aria-invalid="Boolean(quantityError)"
              :aria-describedby="quantityError ? 'inv-correction-qty-msg' : undefined"
              @blur="handleQuantityBlur"
              @input="handleQuantityInput"
              class="block w-full rounded-none bg-obsidian-950/90 border px-3.5 py-2.5 text-base font-mono text-white focus:outline-none transition-colors"
              :class="quantityError ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
            />
            <FormFieldMessage id="inv-correction-qty-msg" :error="quantityError" />
          </div>

          <Transition name="alert-slide">
            <div v-if="movementError" role="alert" class="p-3 rounded-none bg-rose-950/60 border border-rose-400/45 text-xs text-rose-100 flex items-start gap-2">
              <AlertCircle class="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <span>{{ movementError }}</span>
            </div>
          </Transition>

          <div class="pt-4 border-t border-white/15 flex items-center justify-end gap-2.5">
            <button
              aria-label="Close"
              type="button"
              :disabled="correctionBusy"
              @click="correctionItem = null"
              class="lux-btn px-4 py-2 rounded-sm font-sans text-[10px] uppercase tracking-[0.18em] text-white/70 hover:text-white disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              :disabled="correctionBusy"
              class="lux-btn px-5 py-2.5 rounded-sm bg-white text-obsidian-950 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] hover:bg-brass-200 disabled:opacity-50 inline-flex items-center gap-1.5"
              :aria-busy="correctionBusy"
            >
              <Loader2 v-if="correctionBusy" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ correctionBusy ? (movementType === 'stock_in' ? 'Adding stock...' : movementType === 'stock_out' ? 'Removing stock...' : 'Updating quantity...') : 'Save' }}</span>
            </button>
          </div>
        </div>
      </form>
      </div>
    </Transition>
  </div>
</template>
