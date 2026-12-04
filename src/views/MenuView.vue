<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { Wine, UtensilsCrossed } from 'lucide-vue-next'
import { usePublicData } from '../composables/usePublicData'

const emit = defineEmits(['open-reserve'])

const { categories, menuItems: items, menuLoaded, loadMenu } = usePublicData()
const selectedCategory = ref(categories.value[0]?.id ?? null)
const isLoading = ref(!menuLoaded.value && items.value.length === 0)
const errorMessage = ref('')
const brokenImages = ref({})

const initMenu = async (force = false) => {
  if ((!menuLoaded.value && items.value.length === 0) || force) isLoading.value = true
  errorMessage.value = ''
  try {
    await loadMenu(force)
    if (categories.value.length > 0 && selectedCategory.value === null) {
      selectedCategory.value = categories.value[0].id
    }
  } catch {
    if (items.value.length === 0) {
      errorMessage.value = 'Unable to load menu from server right now.'
    }
  } finally {
    isLoading.value = false
  }
}

watch(categories, (cats) => {
  if (cats.length > 0 && selectedCategory.value === null) {
    selectedCategory.value = cats[0].id
  }
}, { immediate: true })

watch(items, () => {
  brokenImages.value = {}
}, { deep: false })

onMounted(() => initMenu())

const filteredItems = computed(() => {
  if (selectedCategory.value === null) return items.value
  return items.value.filter(item => Number(item.category_id) === Number(selectedCategory.value))
})

const markBroken = (id) => {
  brokenImages.value = { ...brokenImages.value, [id]: true }
}

const selectCategory = (catId) => {
  selectedCategory.value = catId
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory">
    <section class="sticky top-20 z-30 bg-obsidian-950/95 backdrop-blur-md border-b border-brass-400/15 py-3 px-4 sm:px-6">
      <div class="max-w-6xl mx-auto flex items-center justify-between flex-wrap gap-3">
        <h1 class="font-cinzel text-base sm:text-lg tracking-[0.18em] text-ivory uppercase">
          The Menu
        </h1>
        <div class="flex items-center flex-wrap gap-2">
          <button
            v-for="cat in categories"
            :key="cat.id"
            @click="selectCategory(cat.id)"
            class="px-4 py-1.5 rounded text-xs font-cinzel font-semibold tracking-widest uppercase transition-all focus:outline-none focus-visible:ring-1 focus-visible:ring-brass-300"
            :class="[
              selectedCategory === cat.id
                ? 'bg-brass-400 text-obsidian-950 shadow-md shadow-brass-400/20'
                : 'bg-espresso/60 text-ivory/70 hover:text-ivory hover:border-brass-400/40 border border-transparent'
            ]"
          >
            {{ cat.name }}
          </button>
        </div>
      </div>
    </section>

    <section class="pt-8 pb-24 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
      <div v-if="isLoading" class="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div
          v-for="n in 4"
          :key="n"
          class="bg-espresso-900/70 border border-brass-400/15 flex flex-col sm:flex-row overflow-hidden animate-pulse"
        >
          <div class="sm:w-2/5 h-48 bg-obsidian-900"></div>
          <div class="sm:w-3/5 p-6 space-y-3">
            <div class="h-5 bg-obsidian-800 rounded w-3/4"></div>
            <div class="h-3 bg-obsidian-800 rounded w-full"></div>
            <div class="h-3 bg-obsidian-800 rounded w-5/6"></div>
            <div class="pt-4 flex justify-between items-center">
              <div class="h-5 bg-obsidian-800 rounded w-20"></div>
              <div class="h-7 bg-obsidian-800 rounded w-24"></div>
            </div>
          </div>
        </div>
      </div>

      <div v-else-if="errorMessage" class="text-center py-16 space-y-3">
        <p class="text-sm text-rose-300">{{ errorMessage }}</p>
        <button
          @click="initMenu(true)"
          class="px-4 py-2 border border-brass-400/40 text-brass-300 text-xs uppercase tracking-widest hover:bg-brass-400/10"
        >
          Retry
        </button>
      </div>

      <div v-else-if="filteredItems.length === 0" class="py-16 flex flex-col items-center justify-center gap-3 text-center text-xs text-ivory-muted uppercase tracking-widest">
        <UtensilsCrossed class="w-8 h-8 text-brass-400/55" />
        <span>No dishes currently available in this category.</span>
      </div>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div
          v-for="item in filteredItems"
          :key="item.id"
          class="group bg-espresso/80 border border-brass-400/20 hover:border-brass-400/60 transition-all duration-300 flex flex-col sm:flex-row overflow-hidden shadow-lg"
        >
          <div class="sm:w-2/5 h-48 sm:h-auto overflow-hidden relative bg-obsidian-950 flex-shrink-0 flex items-center justify-center">
            <img
              v-if="item.image_url && !brokenImages[item.id]"
              :src="item.image_url"
              :alt="item.name"
              @error="markBroken(item.id)"
              class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 filter brightness-90 contrast-105"
              loading="lazy"
            />
            <div v-else class="flex flex-col items-center justify-center text-brass-400/40 p-6">
              <UtensilsCrossed class="w-8 h-8 mb-2" />
              <span class="text-[10px] font-cinzel tracking-widest uppercase">Chef's Selection</span>
            </div>
          </div>

          <div class="sm:w-3/5 p-5 sm:p-6 flex flex-col justify-between space-y-4">
            <div>
              <div class="flex items-start justify-between gap-2">
                <h3 class="font-cinzel text-base sm:text-lg font-bold tracking-wide text-ivory group-hover:text-brass-300 transition-colors leading-snug">
                  {{ item.name }}
                </h3>
              </div>

              <p class="text-xs text-ivory-muted font-serif leading-relaxed mt-2.5 line-clamp-3">
                {{ item.description }}
              </p>

              <p
                v-if="item.in_stock === false || item.stock_remaining === 0"
                class="mt-2.5 inline-flex items-center px-2 py-0.5 rounded bg-rose-950/60 border border-rose-500/35 text-rose-300 text-[10px] font-mono uppercase tracking-wider"
              >
                Out of Stock
              </p>
              <p
                v-else-if="item.stock_remaining !== null && item.stock_remaining !== undefined && item.stock_remaining <= 5"
                class="mt-2.5 inline-flex items-center px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/35 text-amber-300 text-[10px] font-mono uppercase tracking-wider"
              >
                Only {{ item.stock_remaining }} Left
              </p>
            </div>

            <div class="pt-3 border-t border-brass-400/15 flex items-center justify-between">
              <div>
                <span class="text-[9px] uppercase tracking-widest text-ivory/50 block font-sans">Price</span>
                <span class="font-mono text-base font-bold text-brass-400">
                  ₱{{ Number(item.price).toLocaleString() }}
                </span>
              </div>

              <button
                type="button"
                :disabled="item.in_stock === false || item.stock_remaining === 0"
                @click="emit('open-reserve', item.id)"
                class="px-3.5 py-1.5 border text-[10px] font-cinzel font-semibold tracking-widest uppercase transition-colors"
                :class="(item.in_stock === false || item.stock_remaining === 0)
                  ? 'border-ivory/15 text-ivory-muted/40 bg-obsidian-950/50 cursor-not-allowed'
                  : 'border-brass-400/50 text-brass-300 hover:bg-brass-400 hover:text-obsidian-950'"
              >
                {{ (item.in_stock === false || item.stock_remaining === 0) ? 'Sold Out' : 'Reserve Cut' }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="mt-16 p-8 bg-espresso border border-brass-400/30 text-center max-w-3xl mx-auto shadow-xl">
        <div class="flex items-center justify-center gap-2 text-brass-400 mb-2">
          <Wine class="w-4 h-4" />
          <span class="text-xs font-cinzel tracking-[0.2em] uppercase font-bold">Sommelier Pairing Available</span>
        </div>
        <p class="text-xs text-ivory-muted font-serif leading-relaxed">
          Reserve your preferred dry-aged cuts ahead of your seating to ensure availability from our Himalayan salt lockers.
        </p>
      </div>
    </section>
  </div>
</template>
