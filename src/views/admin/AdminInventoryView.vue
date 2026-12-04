<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { Plus, Loader2, X, Package } from 'lucide-vue-next'
import api from '../../composables/useApi'
import { useAuth } from '../../composables/useAuth'
import { useAdminData } from '../../composables/useAdminData'
import { usePublicData } from '../../composables/usePublicData'
import { scrollToFirstError } from '../../utils/formScroll'
import AdminHeader from '../../components/admin/AdminHeader.vue'
import LuxSelect from '../../components/ui/LuxSelect.vue'

const unitOptions = ['kg', 'cuts', 'bottles', 'grams', 'liters', 'pieces'].map(u => ({ value: u, label: u }))

const router = useRouter()
const { logout } = useAuth()
const { inventory, menuItems, isLoading, loadError, loadOverview, syncAdminCache, clearAdminData } = useAdminData()
const { upsertMenuItem } = usePublicData()

const adjustingStockId = ref(null)
const bannerMessage = ref('')
const actionError = ref('')

// Add Stock Item Modal
const isAddModalOpen = ref(false)
const isCreating = ref(false)
const stockModalRef = ref(null)
const modalError = ref('')
const fieldErrors = ref({})
const newStock = ref({
  menu_item_id: '',
  item_name: '',
  category: 'Dry-Aged Beef',
  unit: 'kg',
  current_stock: '',
  minimum_threshold: '',
})

const unlinkedMenuOptions = computed(() => {
  const linkedIds = new Set(
    inventory.value
      .map(inv => Number(inv.menu_item_id))
      .filter(id => Number.isFinite(id) && id > 0)
  )
  const options = menuItems.value
    .filter(m => !linkedIds.has(Number(m.id)))
    .map(m => ({ value: m.id, label: `${m.name} (${m.category})` }))
  return [
    { value: '', label: 'Standalone Pantry Item (Not on Menu)' },
    ...options,
  ]
})

const handleSelectMenuLink = (selectedId) => {
  if (!selectedId) return
  const dish = menuItems.value.find(m => Number(m.id) === Number(selectedId))
  if (!dish) return
  newStock.value.item_name = dish.name
  newStock.value.category = dish.category || newStock.value.category
  const lowerCat = (dish.category || '').toLowerCase()
  newStock.value.unit = lowerCat.includes('wine') ? 'bottles' : lowerCat.includes('steak') ? 'cuts' : 'pieces'
  clearFieldError('item_name')
  clearFieldError('category')
}

const syncLinkedMenuStock = (menuItemId, stockValue, unit, isLowStock) => {
  if (!menuItemId) return
  const stockInt = Math.max(0, Math.floor(Number(stockValue) || 0))
  const idx = menuItems.value.findIndex(m => Number(m.id) === Number(menuItemId))
  if (idx >= 0) {
    const updatedDish = {
      ...menuItems.value[idx],
      stock_remaining: stockInt,
      in_stock: stockInt > 0,
      inventory_unit: unit || menuItems.value[idx].inventory_unit,
      is_low_stock: Boolean(isLowStock),
    }
    menuItems.value[idx] = updatedDish
    upsertMenuItem(updatedDish)
  }
  syncAdminCache()
}

const clearFieldError = (field) => {
  if (fieldErrors.value[field]) {
    delete fieldErrors.value[field]
  }
}

const scrollModalError = async () => {
  await nextTick()
  scrollToFirstError(stockModalRef.value)
}

const openAddStockModal = () => {
  modalError.value = ''
  fieldErrors.value = {}
  newStock.value = {
    menu_item_id: '',
    item_name: '',
    category: 'Dry-Aged Beef',
    unit: 'kg',
    current_stock: '',
    minimum_threshold: '',
  }
  isAddModalOpen.value = true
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

const handleStockAdjust = async (item, type, quantity) => {
  actionError.value = ''
  bannerMessage.value = ''
  adjustingStockId.value = item.id

  try {
    const response = await api.post('/admin/inventory/transactions', {
      inventory_item_id: item.id,
      transaction_type: type,
      quantity,
      reference_note: type === 'stock_in' ? 'Restock logged via Admin' : 'Service usage logged via Admin',
    })
    const resData = response.data.data
    const nextStock = resData.current_stock ?? resData.remaining_stock
    const nextLowStock = Boolean(resData.is_low_stock ?? resData.low_stock_warning)
    const idx = inventory.value.findIndex(i => i.id === item.id)
    if (idx >= 0) {
      inventory.value[idx] = {
        ...inventory.value[idx],
        current_stock: nextStock,
        is_low_stock: nextLowStock,
      }
    }
    syncLinkedMenuStock(item.menu_item_id, nextStock, item.unit, nextLowStock)
    bannerMessage.value = `Updated ${item.item_name}: ${nextStock} ${item.unit}.`
  } catch (err) {
    actionError.value = err?.response?.data?.message || 'Unable to adjust stock.'
  } finally {
    adjustingStockId.value = null
  }
}

const handleCreateStockItem = async () => {
  modalError.value = ''
  fieldErrors.value = {}

  if (!String(newStock.value.item_name || '').trim()) fieldErrors.value.item_name = 'Item name is required.'
  if (!String(newStock.value.category || '').trim()) fieldErrors.value.category = 'Category is required.'
  if (newStock.value.current_stock === '' || newStock.value.current_stock === null || Number(newStock.value.current_stock) < 0) {
    fieldErrors.value.current_stock = 'Enter valid stock quantity.'
  }
  if (newStock.value.minimum_threshold === '' || newStock.value.minimum_threshold === null || Number(newStock.value.minimum_threshold) < 0) {
    fieldErrors.value.minimum_threshold = 'Enter valid alert threshold.'
  }
  if (Object.keys(fieldErrors.value).length > 0) {
    await scrollModalError()
    return
  }

  isCreating.value = true
  try {
    const response = await api.post('/admin/inventory', {
      menu_item_id: newStock.value.menu_item_id ? Number(newStock.value.menu_item_id) : null,
      item_name: newStock.value.item_name.trim(),
      category: newStock.value.category.trim(),
      unit: newStock.value.unit,
      current_stock: Number(newStock.value.current_stock),
      minimum_threshold: Number(newStock.value.minimum_threshold),
    })
    const created = response.data.data
    inventory.value = [...inventory.value, created]
    syncLinkedMenuStock(created.menu_item_id, created.current_stock, created.unit, created.is_low_stock)
    bannerMessage.value = `Added "${created.item_name}" to inventory.`
    newStock.value = { menu_item_id: '', item_name: '', category: 'Dry-Aged Beef', unit: 'kg', current_stock: '', minimum_threshold: '' }
    isAddModalOpen.value = false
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
      modalError.value = err?.response?.data?.message || 'Unable to create stock item.'
    }
    await scrollModalError()
  } finally {
    isCreating.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory flex flex-col">
    <AdminHeader />

    <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-brass-400/15">
        <h1 class="font-cinzel text-base sm:text-lg tracking-[0.18em] text-ivory uppercase">
          Inventory
        </h1>

        <button
          @click="openAddStockModal"
          class="px-4 py-2 rounded bg-brass-400 text-obsidian-950 text-xs font-bold uppercase tracking-wider hover:bg-brass-300 inline-flex items-center gap-1.5"
        >
          <Plus class="w-4 h-4" />
          <span>Add Stock Item</span>
        </button>
      </div>

      <div v-if="loadError || actionError" class="p-3 rounded-lg bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs">
        {{ loadError || actionError }}
      </div>
      <div v-if="bannerMessage" class="p-3 rounded-lg bg-emerald-950/60 border border-emerald-500/50 text-emerald-200 text-xs flex items-center justify-between">
        <span>{{ bannerMessage }}</span>
        <button @click="bannerMessage = ''" class="text-emerald-300 hover:text-white"><X class="w-4 h-4" /></button>
      </div>

      <!-- Loading Skeleton -->
      <div v-if="isLoading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
        <div v-for="n in 6" :key="n" class="h-44 bg-espresso-900 border border-brass-400/15 rounded-lg"></div>
      </div>

      <!-- Empty State -->
      <div v-else-if="inventory.length === 0" class="py-14 px-4 flex flex-col items-center justify-center gap-2.5 text-center text-xs text-ivory-muted bg-espresso-900 border border-brass-400/20 rounded-lg">
        <Package class="w-8 h-8 text-brass-400/55" />
        <span>No inventory items logged yet.</span>
      </div>

      <!-- Inventory Cards -->
      <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div
          v-for="item in inventory"
          :key="item.id"
          class="p-4 bg-espresso-900 border rounded-lg flex flex-col justify-between"
          :class="item.is_low_stock ? 'border-rose-500/50 shadow-md shadow-rose-500/10' : 'border-brass-400/20'"
        >
          <div>
            <div class="flex items-center justify-between gap-2 mb-2">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="text-[10px] uppercase tracking-widest text-brass-400 font-semibold truncate">{{ item.category }}</span>
                <span
                  v-if="item.menu_item_id"
                  class="px-1.5 py-0.5 rounded text-[8px] font-mono uppercase tracking-wider bg-brass-400/15 border border-brass-400/35 text-brass-300 flex-shrink-0"
                >
                  Menu
                </span>
              </div>
              <span
                class="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider flex-shrink-0"
                :class="item.is_low_stock
                  ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                  : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'"
              >
                {{ item.is_low_stock ? 'LOW STOCK' : 'OPTIMAL' }}
              </span>
            </div>
            <h2 class="font-serif text-base font-bold text-ivory">{{ item.item_name }}</h2>

            <div class="my-3 flex items-baseline gap-2">
              <span class="font-mono text-2xl font-bold" :class="item.is_low_stock ? 'text-rose-400' : 'text-brass-300'">
                {{ item.current_stock }}
              </span>
              <span class="text-xs text-ivory-muted uppercase">{{ item.unit }}</span>
            </div>
          </div>

          <div class="flex items-center justify-between text-[11px] font-mono text-ivory-muted/80 mb-3">
            <span>Alert threshold:</span>
            <span>&lt;= {{ item.minimum_threshold }} {{ item.unit }}</span>
          </div>

          <div class="pt-3 border-t border-brass-400/15 flex justify-between gap-2">
            <button
              @click="handleStockAdjust(item, 'stock_in', 5)"
              :disabled="adjustingStockId === item.id"
              class="px-3 py-1.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono uppercase hover:bg-emerald-500/25 inline-flex items-center gap-1 disabled:opacity-50"
            >
              <Loader2 v-if="adjustingStockId === item.id" class="w-3 h-3 animate-spin" />
              <span>{{ adjustingStockId === item.id ? 'Saving...' : '+5 Restock' }}</span>
            </button>
            <button
              @click="handleStockAdjust(item, 'stock_out', 1)"
              :disabled="adjustingStockId === item.id"
              class="px-3 py-1.5 rounded bg-obsidian-950 border border-brass-400/30 text-brass-300 text-[10px] font-mono uppercase hover:bg-brass-400/10 inline-flex items-center gap-1 disabled:opacity-50"
            >
              <span>{{ adjustingStockId === item.id ? 'Saving...' : '-1 Used' }}</span>
            </button>
          </div>
        </div>
      </div>
    </main>

    <!-- Add Stock Item Modal -->
    <div
      v-if="isAddModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/85"
      @click.self="!isCreating && (isAddModalOpen = false)"
    >
      <div ref="stockModalRef" class="w-full max-w-md bg-espresso-900 border border-brass-400/40 rounded-xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div class="h-1 w-full bg-gradient-to-r from-brass-400/20 via-brass-400 to-brass-400/20 flex-shrink-0"></div>
        <div class="px-6 py-4 border-b border-brass-400/20 flex items-center justify-between flex-shrink-0">
          <h2 class="font-cinzel text-sm font-bold tracking-widest uppercase text-ivory">Add Stock Item</h2>
          <button @click="isAddModalOpen = false" class="text-ivory-muted hover:text-ivory p-1"><X class="w-4 h-4" /></button>
        </div>
        <form @submit.prevent="handleCreateStockItem" novalidate class="p-6 space-y-3 text-xs overflow-y-auto">
          <div>
            <label class="block text-[10px] font-mono uppercase text-brass-400 mb-1">Link Menu Dish (Optional)</label>
            <LuxSelect
              v-model="newStock.menu_item_id"
              :options="unlinkedMenuOptions"
              trigger-class="text-base sm:text-xs"
              @change="handleSelectMenuLink"
            />
          </div>
          <div :data-error="Boolean(fieldErrors.item_name)">
            <label class="block text-[10px] font-mono uppercase text-brass-400 mb-1">Item Name</label>
            <input
              v-model="newStock.item_name"
              @input="clearFieldError('item_name')"
              placeholder="e.g. A5 Miyazaki Striploin Loins"
              class="w-full bg-obsidian-950 border rounded px-3 py-2 text-base sm:text-xs text-ivory focus:outline-none"
              :class="fieldErrors.item_name ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
            />
            <p v-if="fieldErrors.item_name" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.item_name }}</p>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div :data-error="Boolean(fieldErrors.category)">
              <label class="block text-[10px] font-mono uppercase text-brass-400 mb-1">Category</label>
              <input
                v-model="newStock.category"
                @input="clearFieldError('category')"
                class="w-full bg-obsidian-950 border rounded px-3 py-2 text-base sm:text-xs text-ivory focus:outline-none"
                :class="fieldErrors.category ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
              />
              <p v-if="fieldErrors.category" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.category }}</p>
            </div>
            <div>
              <label class="block text-[10px] font-mono uppercase text-brass-400 mb-1">Unit</label>
              <LuxSelect
                v-model="newStock.unit"
                :options="unitOptions"
                trigger-class="text-base sm:text-xs"
              />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div :data-error="Boolean(fieldErrors.current_stock)">
              <label class="block text-[10px] font-mono uppercase text-brass-400 mb-1">Current Stock</label>
              <input
                v-model="newStock.current_stock"
                type="number"
                step="0.01"
                min="0"
                @input="clearFieldError('current_stock')"
                class="w-full bg-obsidian-950 border rounded px-3 py-2 text-base sm:text-xs text-ivory font-mono focus:outline-none"
                :class="fieldErrors.current_stock ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
              />
              <p v-if="fieldErrors.current_stock" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.current_stock }}</p>
            </div>
            <div :data-error="Boolean(fieldErrors.minimum_threshold)">
              <label class="block text-[10px] font-mono uppercase text-brass-400 mb-1">Alert At</label>
              <input
                v-model="newStock.minimum_threshold"
                type="number"
                step="0.01"
                min="0"
                @input="clearFieldError('minimum_threshold')"
                class="w-full bg-obsidian-950 border rounded px-3 py-2 text-base sm:text-xs text-ivory font-mono focus:outline-none"
                :class="fieldErrors.minimum_threshold ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
              />
              <p v-if="fieldErrors.minimum_threshold" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.minimum_threshold }}</p>
            </div>
          </div>

          <p v-if="modalError" role="alert" :data-error="true" class="p-2.5 rounded bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs">
            {{ modalError }}
          </p>

          <div class="pt-3 flex justify-end gap-2">
            <button type="button" @click="isAddModalOpen = false" class="px-4 py-2 text-ivory-muted hover:text-ivory">Cancel</button>
            <button type="submit" :disabled="isCreating" class="px-5 py-2 rounded bg-brass-400 text-obsidian-950 font-bold uppercase tracking-wider hover:bg-brass-300 inline-flex items-center gap-1.5 disabled:opacity-50">
              <Loader2 v-if="isCreating" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ isCreating ? 'Saving...' : 'Save Item' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
