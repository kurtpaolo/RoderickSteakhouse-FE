<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Plus, Minus, Loader2, X, Package } from 'lucide-vue-next'
import api from '../../composables/useApi'
import { useAuth } from '../../composables/useAuth'
import { useAdminData } from '../../composables/useAdminData'
import AdminHeader from '../../components/admin/AdminHeader.vue'
import LuxSelect from '../../components/ui/LuxSelect.vue'


const stockSortOptions = [
  { value: 'default', label: 'Sort: Default' },
  { value: 'lowest', label: 'Stock: Lowest First' },
  { value: 'highest', label: 'Stock: Highest First' },
]

const router = useRouter()
const { logout, role } = useAuth()
const { categories, inventory, isLoading, loadError, loadOverview, clearAdminData } = useAdminData()

const selectedCategoryFilter = ref('all')
const stockSortOrder = ref('default')

const inventoryCategories = computed(() => {
  const present = new Set(
    inventory.value
      .map(i => (i.category || '').trim())
      .filter(Boolean)
  )
  const ordered = []
  for (const cat of categories.value) {
    if (cat?.name && present.has(cat.name)) {
      ordered.push(cat.name)
      present.delete(cat.name)
    }
  }
  return [...ordered, ...Array.from(present).sort((a, b) => a.localeCompare(b))]
})

const displayedInventory = computed(() => {
  const list = selectedCategoryFilter.value === 'all'
    ? [...inventory.value]
    : inventory.value.filter(i => (i.category || '').trim() === selectedCategoryFilter.value)

  if (stockSortOrder.value === 'lowest') {
    list.sort((a, b) => Number(a.current_stock) - Number(b.current_stock) || a.item_name.localeCompare(b.item_name))
  } else if (stockSortOrder.value === 'highest') {
    list.sort((a, b) => Number(b.current_stock) - Number(a.current_stock) || a.item_name.localeCompare(b.item_name))
  }

  return list
})
const bannerMessage = ref('')
const actionError = ref('')

const correctionItem = ref(null)
const movementType = ref('adjustment')
const correctionQuantity = ref(0)
const movementError = ref('')
const correctionBusy = ref(false)
const movementKey = ref(crypto.randomUUID())
watch([correctionQuantity, movementType, correctionItem], () => { movementKey.value = crypto.randomUUID() })
const openMovement = (item, type) => {
  correctionItem.value = { ...item }
  movementType.value = type
  correctionQuantity.value = type === 'adjustment' ? Number(item.current_stock) : 1
  movementError.value = ''
  actionError.value = ''
}
const correctQuantity = async () => {
  if (!correctionItem.value || correctionBusy.value) return
  const quantity = Number(correctionQuantity.value)
  if (correctionQuantity.value === '' || !Number.isInteger(quantity) || quantity < (movementType.value === 'adjustment' ? 0 : 1)) {
    movementError.value = movementType.value === 'adjustment' ? 'Enter a whole quantity of zero or more.' : 'Enter a whole quantity of at least one.'
    return
  }
  correctionBusy.value = true
  movementError.value = ''
  try {
    await api.post('/admin/inventory/transactions', {
      inventory_item_id: correctionItem.value.id, transaction_type: movementType.value,
      quantity, ...(movementType.value === 'adjustment' ? { expected_quantity: Number(correctionItem.value.current_stock) } : {}),
    }, { headers: { 'Idempotency-Key': movementKey.value } })
    correctionItem.value = null
    await loadOverview(true)
  } catch (err) { movementError.value = err?.response?.data?.message || 'Unable to update quantity. Try again.' }
  finally { correctionBusy.value = false }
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

    <main class="flex-1 max-w-[1440px] w-full mx-auto px-5 sm:px-10 lg:px-14 py-7 space-y-6">
      <div class="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-ivory/10">
        <div class="space-y-3">
          <div>
            <h1 class="font-bacasime text-2xl sm:text-[1.75rem] tracking-[0.14em] text-ivory uppercase leading-none mt-1.5">
              Inventory
            </h1>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <div class="flex flex-wrap items-center gap-1.5 font-sans text-[10px] uppercase tracking-[0.2em]">
              <button
                @click="selectedCategoryFilter = 'all'"
                class="px-3.5 py-2 border transition-colors"
                :class="selectedCategoryFilter === 'all'
                  ? 'bg-ivory/90 text-obsidian-950 border-ivory/90 font-semibold'
                  : 'bg-obsidian-900 border-ivory/15 text-ivory/60 hover:text-ivory hover:border-ivory/35'"
              >
                All
              </button>
              <button
                v-for="cat in inventoryCategories"
                :key="cat"
                @click="selectedCategoryFilter = cat"
                class="px-3.5 py-2 border transition-colors"
                :class="selectedCategoryFilter === cat
                  ? 'bg-ivory/90 text-obsidian-950 border-ivory/90 font-semibold'
                  : 'bg-obsidian-900 border-ivory/15 text-ivory/60 hover:text-ivory hover:border-ivory/35'"
              >
                {{ cat }}
              </button>
            </div>

            <div class="w-48">
              <LuxSelect
                v-model="stockSortOrder"
                :options="stockSortOptions"
                trigger-class="bg-obsidian-900 border-ivory/20 py-2 font-sans text-[10px] uppercase tracking-[0.16em]"
              />
            </div>
          </div>
        </div>


      </div>

      <div v-if="loadError || actionError" class="p-3.5 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs">
        {{ loadError || actionError }}
      </div>
      <div v-if="bannerMessage" class="p-3.5 bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs flex items-center justify-between">
        <span>{{ bannerMessage }}</span>
        <button @click="bannerMessage = ''" class="text-emerald-300 hover:text-ivory"><X class="w-4 h-4" /></button>
      </div>

      <!-- Loading Skeleton -->
      <div v-if="isLoading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
        <div v-for="n in 6" :key="n" class="h-44 bg-obsidian-900 border border-ivory/15"></div>
      </div>

      <!-- Empty State -->
      <div v-else-if="displayedInventory.length === 0" class="py-16 px-4 flex flex-col items-center justify-center gap-3 text-center text-xs text-ivory/55 bg-obsidian-900 border border-ivory/15">
        <Package class="w-7 h-7 text-ivory/35" />
        <span class="font-sans uppercase tracking-[0.2em] text-[10px]">
          {{ inventory.length === 0 ? 'No inventory items logged yet' : 'No stock items in this category' }}
        </span>
      </div>

      <!-- Inventory Cards -->
      <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div
          v-for="item in displayedInventory"
          :key="item.id"
          class="p-5 bg-obsidian-900 border flex flex-col justify-between transition-colors"
          :class="item.is_low_stock ? 'border-rose-500/45' : 'border-ivory/15 hover:border-ivory/35'"
        >
          <div>
            <div class="flex items-center justify-between gap-2 mb-2.5">
              <div class="flex items-center gap-2 min-w-0">
                <span class="text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/50 truncate">{{ item.category }}</span>
                <span
                  v-if="item.menu_item_id"
                  class="px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider bg-brass-400/10 border border-brass-400/35 text-brass-300 flex-shrink-0"
                >
                  Menu
                </span>
              </div>
              <span
                class="px-2 py-0.5 text-[9px] font-mono uppercase tracking-wider border flex-shrink-0"
                :class="item.is_low_stock
                  ? 'bg-rose-500/10 text-rose-300 border-rose-500/40'
                  : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/35'"
              >
                {{ item.is_low_stock ? 'LOW STOCK' : 'OPTIMAL' }}
              </span>
            </div>
            <h2 class="font-alegreya text-[17px] text-ivory leading-snug">{{ item.item_name }}</h2>

          </div>

          <div class="mt-5 pt-4 border-t border-ivory/10 grid grid-cols-3 gap-2">
            <button type="button" :disabled="role !== 'admin'" :aria-label="`Quantity for ${item.item_name}: ${item.current_stock}${role === 'admin' ? ', edit quantity' : ''}`" class="min-h-16 border border-ivory/25 px-2 py-2 text-center hover:border-ivory/60 disabled:cursor-default disabled:hover:border-ivory/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brass-300" @click="openMovement(item, 'adjustment')">
              <span class="block text-xs text-ivory/75">Quantity</span>
              <span class="block font-mono text-xl mt-1" :class="item.is_low_stock ? 'text-rose-300' : 'text-ivory'">{{ item.current_stock }}</span>
            </button>
            <button type="button" :aria-label="`Stock In for ${item.item_name}`" class="min-h-16 border border-ivory/25 px-2 py-2 text-xs inline-flex flex-col items-center justify-center gap-1.5 hover:border-ivory/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brass-300" @click="openMovement(item, 'stock_in')"><Plus class="w-4 h-4" />Stock In</button>
            <button type="button" :disabled="Number(item.current_stock) === 0" :aria-label="`Stock Out for ${item.item_name}`" class="min-h-16 border border-ivory/25 px-2 py-2 text-xs inline-flex flex-col items-center justify-center gap-1.5 hover:border-ivory/60 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-brass-300" @click="openMovement(item, 'stock_out')"><Minus class="w-4 h-4" />Stock Out</button>
          </div>
        </div>
      </div>
    </main>

    <div v-if="correctionItem" role="dialog" aria-modal="true" aria-labelledby="quantity-correction-title" class="fixed inset-0 z-50 bg-obsidian-950/90 flex items-center justify-center p-4" @keydown.esc="!correctionBusy && (correctionItem = null)">
      <form @submit.prevent="correctQuantity" class="w-full max-w-md p-6 bg-obsidian-900 border border-ivory/20 space-y-4">
        <h2 id="quantity-correction-title" class="font-bacasime text-2xl">{{ movementType === 'adjustment' ? 'Quantity' : movementType === 'stock_in' ? 'Stock In' : 'Stock Out' }}</h2>
        <p class="text-sm text-ivory/75">{{ correctionItem.item_name }}</p>
        <label class="block text-sm">{{ movementType === 'adjustment' ? 'Available quantity' : 'Quantity' }}<input v-model="correctionQuantity" type="number" :min="movementType === 'adjustment' ? 0 : 1" max="2147483647" step="1" required class="block w-full mt-2 bg-obsidian-950 border border-ivory/25 p-3 text-base" /></label>
        <p v-if="movementError" role="alert" class="text-sm text-rose-300">{{ movementError }}</p>
        <div class="flex gap-3">
          <button type="submit" :disabled="correctionBusy" class="min-h-11 flex-1 bg-ivory text-obsidian-950 p-3 text-sm disabled:opacity-50 inline-flex justify-center items-center gap-2"><Loader2 v-if="correctionBusy" class="w-4 h-4 animate-spin" />{{ correctionBusy ? 'Saving…' : 'Save' }}</button>
          <button aria-label="Close" type="button" :disabled="correctionBusy" @click="correctionItem = null" class="min-h-11 flex-1 border border-ivory/30 p-3 text-sm disabled:opacity-50">Cancel</button>
        </div>
      </form>
    </div>
  </div>
</template>
