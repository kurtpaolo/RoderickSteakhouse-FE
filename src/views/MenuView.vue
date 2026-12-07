<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { Wine, UtensilsCrossed } from 'lucide-vue-next'
import { usePublicData } from '../composables/usePublicData'

const emit = defineEmits(['open-reserve'])

const { categories, menuItems: items, menuLoaded, loadMenu } = usePublicData()
const activeCategoryId = ref(null)
const isLoading = ref(!menuLoaded.value && items.value.length === 0)
const errorMessage = ref('')
const brokenImages = ref({})

const initMenu = async (force = false) => {
  if ((!menuLoaded.value && items.value.length === 0) || force) isLoading.value = true
  errorMessage.value = ''
  try {
    await loadMenu(force)
    if (categories.value.length > 0 && activeCategoryId.value === null) {
      activeCategoryId.value = categories.value[0].id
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
  if (cats.length > 0 && activeCategoryId.value === null) {
    activeCategoryId.value = cats[0].id
  }
}, { immediate: true })

watch(items, () => {
  brokenImages.value = {}
}, { deep: false })

onMounted(() => initMenu())

const groupedCategories = computed(() => {
  return categories.value
    .map((cat) => ({
      ...cat,
      items: items.value.filter(item => Number(item.category_id) === Number(cat.id)),
    }))
    .filter(group => group.items.length > 0)
})

const markBroken = (id) => {
  brokenImages.value = { ...brokenImages.value, [id]: true }
}

const isSoldOut = (item) => {
  return item.in_stock === false || item.stock_remaining === 0
}

const scrollToCategory = (catId) => {
  activeCategoryId.value = catId
  const el = document.getElementById(`menu-cat-${catId}`)
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory">
    <!-- Minimal Page Intro & Sticky Quick-Jump Bar -->
    <section class="relative w-full overflow-hidden min-h-[240px] sm:min-h-[290px] lg:min-h-[320px] py-14 sm:py-20 px-5 sm:px-10 lg:px-14 text-center flex items-center justify-center bg-obsidian-950">
      <img
        src="/menu-background.jpg"
        alt="Roderick Steakhouse kitchen and dining room"
        class="absolute inset-0 w-full h-full object-cover object-[50%_56%]"
      />
      <div
        aria-hidden="true"
        class="absolute inset-0 bg-gradient-to-b from-obsidian-950/65 via-obsidian-950/50 to-obsidian-950/85 pointer-events-none"
      ></div>

      <div class="relative z-10 max-w-3xl mx-auto space-y-3">
        <span class="block font-sans text-[10px] tracking-[0.32em] uppercase text-white/85 drop-shadow-sm">
          Curated Selection
        </span>
        <h1 class="font-bacasime text-4xl sm:text-5xl lg:text-6xl text-white tracking-[0.03em] leading-none drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)]">
          The Menu
        </h1>
        <p class="font-alegreya text-base sm:text-lg text-white/90 max-w-xl mx-auto drop-shadow-sm">
          Dry-aged USDA Prime cuts, cellar reserve pours, and seasonal accompaniments prepared to order.
        </p>
      </div>
    </section>

    <div
      v-if="groupedCategories.length > 1"
      class="sticky top-16 sm:top-20 z-30 bg-obsidian-950/90 backdrop-blur-md border-y border-white/15 py-3 px-5 sm:px-10"
    >
      <div class="max-w-5xl mx-auto flex items-center justify-center flex-wrap gap-6 sm:gap-10">
        <button
          v-for="group in groupedCategories"
          :key="group.id"
          type="button"
          @click="scrollToCategory(group.id)"
          class="font-sans text-[11px] uppercase tracking-[0.24em] py-1 transition-colors border-b-2"
          :class="activeCategoryId === group.id
            ? 'text-white border-white font-semibold'
            : 'text-white/60 border-transparent hover:text-white'"
        >
          {{ group.name }}
        </button>
      </div>
    </div>

    <!-- Menu Body -->
    <section class="pt-14 sm:pt-16 pb-24 px-5 sm:px-10 lg:px-14 max-w-[1440px] mx-auto">
      <!-- Loading Skeleton -->
      <div v-if="isLoading" class="space-y-16">
        <div class="text-center space-y-3 animate-pulse">
          <div class="h-3 w-24 bg-white/10 rounded mx-auto"></div>
          <div class="h-10 w-44 bg-white/10 rounded mx-auto"></div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-8">
          <div v-for="n in 6" :key="n" class="flex items-start gap-5 animate-pulse">
            <div class="w-40 h-40 sm:w-52 sm:h-52 lg:w-60 lg:h-60 rounded-sm bg-white/10 flex-shrink-0"></div>
            <div class="flex-1 space-y-2.5 pt-1">
              <div class="flex justify-between gap-4">
                <div class="h-5 w-40 bg-white/10 rounded"></div>
                <div class="h-5 w-16 bg-white/10 rounded"></div>
              </div>
              <div class="h-3 w-full bg-white/10 rounded"></div>
              <div class="h-3 w-4/5 bg-white/10 rounded"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Error State -->
      <div v-else-if="errorMessage" class="text-center py-20 space-y-4">
        <p class="font-alegreya text-base text-rose-300">{{ errorMessage }}</p>
        <button
          type="button"
          @click="initMenu(true)"
          class="px-7 py-2.5 bg-transparent text-white border border-white/60 font-sans text-[11px] uppercase tracking-[0.22em] hover:bg-white hover:text-obsidian-950 transition-colors"
        >
          Retry
        </button>
      </div>

      <!-- Empty State -->
      <div v-else-if="groupedCategories.length === 0" class="py-20 flex flex-col items-center justify-center gap-3 text-center">
        <UtensilsCrossed class="w-7 h-7 text-white/50" />
        <span class="font-alegreya text-base text-white/75">No dishes currently available on the menu.</span>
      </div>

      <!-- Single-Page Categorized Menu -->
      <div v-else class="space-y-20 sm:space-y-24">
        <div
          v-for="(group, index) in groupedCategories"
          :key="group.id"
          :id="`menu-cat-${group.id}`"
          class="scroll-mt-36"
        >
          <!-- Centered Category Header (Inspired by Reference) -->
          <div class="text-center mb-12 sm:mb-14">
            <span class="block font-sans text-[10px] tracking-[0.32em] uppercase text-white/70">
              {{ String(index + 1).padStart(2, '0') }} · Course Selection
            </span>

            <!-- Minimal Ornamental Divider -->
            <div class="my-3 flex items-center justify-center gap-3 text-white/55" aria-hidden="true">
              <span class="w-10 h-[1px] bg-current"></span>
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none">
                <path d="M12 5L15.5 12L12 19L8.5 12L12 5Z" stroke="currentColor" stroke-width="1.2" />
              </svg>
              <span class="w-10 h-[1px] bg-current"></span>
            </div>

            <h2 class="font-bacasime text-4xl sm:text-5xl text-white tracking-[0.02em] leading-none">
              {{ group.name }}
            </h2>
          </div>

          <!-- Two-Column Split Menu Grid with Center Vertical Hairline -->
          <div class="relative grid grid-cols-1 md:grid-cols-2 gap-y-8 sm:gap-y-10 md:gap-x-16 lg:gap-x-20">
            <div
              aria-hidden="true"
              class="hidden md:block pointer-events-none absolute top-1 bottom-1 left-1/2 -translate-x-1/2 w-[1px] bg-white/20"
            ></div>

            <article
              v-for="item in group.items"
              :key="item.id"
              class="group flex items-start gap-5 sm:gap-6"
            >
              <!-- Large Dish Thumbnail -->
              <div class="w-40 h-40 sm:w-52 sm:h-52 lg:w-60 lg:h-60 rounded-sm overflow-hidden bg-obsidian-900 border border-white/20 flex-shrink-0 flex items-center justify-center">
                <img
                  v-if="item.image_url && !brokenImages[item.id]"
                  :src="item.image_url"
                  :alt="item.name"
                  @error="markBroken(item.id)"
                  class="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                />
                <UtensilsCrossed v-else class="w-5 h-5 text-white/35" />
              </div>

              <!-- Dish Details -->
              <div class="flex-1 min-w-0 pt-0.5">
                <div class="flex items-baseline justify-between gap-4">
                  <h3 class="font-alegreya font-medium text-lg sm:text-[19px] text-white group-hover:text-brass-200 transition-colors leading-snug">
                    {{ item.name }}
                  </h3>
                  <span class="font-alegreya font-medium text-base sm:text-lg text-white tabular-nums whitespace-nowrap">
                    ₱{{ Number(item.price).toLocaleString() }}
                  </span>
                </div>

                <p class="mt-1.5 font-alegreya text-sm sm:text-[15px] text-white/75 leading-relaxed line-clamp-3">
                  {{ item.description }}
                </p>

                <div class="mt-3.5 flex items-center justify-between gap-3">
                  <span
                    v-if="isSoldOut(item)"
                    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/25 border border-rose-400/60 font-sans text-[11px] leading-none font-medium tracking-[0.05em] text-rose-100"
                  >
                    <span class="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
                    <span>Out of Stock</span>
                  </span>
                  <span
                    v-else-if="item.stock_remaining !== null && item.stock_remaining !== undefined && item.stock_remaining <= 5"
                    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/25 font-sans text-[11px] leading-none tabular-nums text-white"
                  >
                    <span class="uppercase tracking-[0.08em] text-white/75 leading-none">Qty</span>
                    <span class="font-semibold leading-none">{{ item.stock_remaining }}</span>
                  </span>
                  <span v-else></span>

                  <button
                    type="button"
                    :disabled="isSoldOut(item)"
                    @click="emit('open-reserve', item.id)"
                    class="px-4 py-1.5 rounded-sm border font-sans text-[10px] font-semibold tracking-[0.18em] uppercase transition-all"
                    :class="isSoldOut(item)
                      ? 'border-white/20 text-white/40 bg-white/[0.04] cursor-not-allowed'
                      : 'bg-white text-obsidian-950 border-white hover:bg-brass-200 hover:border-brass-200 active:scale-[0.98]'"
                  >
                    {{ isSoldOut(item) ? 'Sold Out' : 'Reserve Cut' }}
                  </button>
                </div>
              </div>
            </article>
          </div>
        </div>
      </div>

      <!-- Minimal Sommelier Footer Note -->
      <div class="mt-20 sm:mt-24 pt-12 border-t border-white/15 text-center max-w-2xl mx-auto space-y-2.5">
        <div class="flex items-center justify-center gap-2 text-white/85">
          <Wine class="w-4 h-4" />
          <span class="font-sans text-[10px] tracking-[0.28em] uppercase">
            Sommelier Pairing Available
          </span>
        </div>
        <p class="font-alegreya text-sm sm:text-base text-white/75 leading-relaxed">
          Reserve your preferred dry-aged cuts ahead of your seating to ensure availability from our Himalayan salt lockers.
        </p>
      </div>
    </section>
  </div>
</template>
