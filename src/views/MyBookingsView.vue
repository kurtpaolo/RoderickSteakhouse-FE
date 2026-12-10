<script setup>
import { inject, ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { CalendarX, Receipt, UtensilsCrossed, AlertCircle, User, Loader2 } from 'lucide-vue-next'
import api from '../composables/useApi'
import { useAuth } from '../composables/useAuth'
import { resolveSeatingPhase as computeSeatingPhase } from '../utils/seatingPhase'
import SkeletonBlock from '../components/ui/SkeletonBlock.vue'

const loadingReceipt = inject('loadingReceipt')
const emit = defineEmits(['open-auth', 'open-reserve', 'view-receipt'])

const router = useRouter()
const { user, isAuthenticated } = useAuth()

const bookings = ref([])
const isLoading = ref(false)
const errorMessage = ref('')
const statusFilter = ref('all')
const currentPage = ref(1)
const serverPages = ref(1)
let bookingRequestVersion = 0

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'cancelled', label: 'Cancelled' },
]

// Track which booking IDs the patron has already viewed under each status tab
const seenByStatus = ref({})

const seenStorageKey = computed(() => {
  const uid = user.value?.id || 'guest'
  return `roderick_my_bookings_seen_v2_${uid}`
})

const loadSeenState = () => {
  try {
    const raw = localStorage.getItem(seenStorageKey.value)
    if (!raw) {
      seenByStatus.value = {}
      return
    }
    const parsed = JSON.parse(raw)
    seenByStatus.value = parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    seenByStatus.value = {}
  }
}

const persistSeenState = () => {
  try {
    localStorage.setItem(seenStorageKey.value, JSON.stringify(seenByStatus.value))
  } catch {
    // Ignore storage quota errors
  }
}

const markStatusTabSeen = (tabId) => {
  if (!tabId || tabId === 'all') return
  const idsInStatus = bookings.value
    .filter(b => b.status === tabId)
    .map(b => Number(b.id))

  const existing = Array.isArray(seenByStatus.value[tabId]) ? seenByStatus.value[tabId] : []
  const merged = Array.from(new Set([...existing, ...idsInStatus]))
  seenByStatus.value = {
    ...seenByStatus.value,
    [tabId]: merged,
  }
  persistSeenState()
}

const unseenCountForTab = (tabId) => {
  if (!tabId || tabId === 'all') return 0
  if (statusFilter.value === tabId) return 0
  const seenSet = new Set(Array.isArray(seenByStatus.value[tabId]) ? seenByStatus.value[tabId] : [])
  return bookings.value.filter(b => b.status === tabId && !seenSet.has(Number(b.id))).length
}

const formatBadgeCount = (count) => (count > 99 ? '99+' : String(count))

const selectStatusTab = (tabId) => {
  statusFilter.value = tabId
  if (tabId !== 'all') {
    markStatusTabSeen(tabId)
  }
}

const loadMyBookings = async (silent = false) => {
  if (!isAuthenticated.value) {
    bookings.value = []
    return
  }
  if (!silent) {
    isLoading.value = true
  }
  errorMessage.value = ''
  try {
    const requestVersion = ++bookingRequestVersion
    const response = await api.get('/reservations', { params: { page: currentPage.value, status: statusFilter.value } })
    if (requestVersion !== bookingRequestVersion) return
    bookings.value = response.data.data || []
    serverPages.value = response.data.meta?.last_page || 1
    if (statusFilter.value !== 'all') {
      markStatusTabSeen(statusFilter.value)
    }
  } catch {
    if (!silent) {
      errorMessage.value = 'Unable to load your reservations right now.'
    }
  } finally {
    isLoading.value = false
  }
}

const clockMs = ref(Date.now())
let phaseClockTimer = null
const syncPhaseClock = () => {
  clockMs.value = Date.now()
}
const handlePhaseVisibility = () => {
  if (document.visibilityState === 'visible') syncPhaseClock()
}

const handleWindowFocus = () => {
  syncPhaseClock()
  if (isAuthenticated.value) {
    loadMyBookings(true)
  }
}

onMounted(() => {
  loadSeenState()
  loadMyBookings(false)
  syncPhaseClock()
  phaseClockTimer = window.setInterval(syncPhaseClock, 15000)
  window.addEventListener('focus', handleWindowFocus)
  document.addEventListener('visibilitychange', handlePhaseVisibility)
})

onUnmounted(() => {
  if (phaseClockTimer) {
    window.clearInterval(phaseClockTimer)
    phaseClockTimer = null
  }
  window.removeEventListener('focus', handleWindowFocus)
  document.removeEventListener('visibilitychange', handlePhaseVisibility)
})

watch(seenStorageKey, () => {
  loadSeenState()
})

watch(() => user.value?.id, (accountId) => {
  bookingRequestVersion++
  bookings.value = []
  currentPage.value = 1
  if (accountId) {
    loadSeenState()
    loadMyBookings(false)
  }
})

const totalPages = computed(() => serverPages.value)
watch([currentPage, statusFilter], () => loadMyBookings())

watch(statusFilter, () => {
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

const resolveSeatingPhase = (booking) => computeSeatingPhase(booking, clockMs.value)

const phaseLabel = (booking) => ({
  upcoming: 'Confirmed',
  in_progress: 'In Progress',
  completed: 'Completed',
  voided: 'Voided',
})[resolveSeatingPhase(booking)] || 'Confirmed'

const phaseClass = (booking) => {
  const phase = resolveSeatingPhase(booking)
  if (phase === 'voided') return 'text-rose-300'
  if (phase === 'completed') return 'text-white/70'
  if (phase === 'in_progress') return 'text-amber-200'
  return 'text-emerald-300'
}

const getAreaPreviewImage = (areaName) => {
  const name = String(areaName || '').toLowerCase()
  if (name.includes('wine') || name.includes('cellar')) return '/wine-cellar.jpg'
  if (name.includes('skyline') || name.includes('mezzanine') || name.includes('terrace')) return '/skyline.jpg'
  if (name.includes('chef')) return '/chef-experience.jpg'
  return '/dining-hall.jpg'
}

const formatPreorders = (booking) => {
  const items = booking.preordered_items || []
  if (!items.length) return ''
  return items.map(i => `${i.quantity}x ${i.item_name}`).join(', ')
}

const voidReasonText = (booking) => {
  if (booking.status !== 'cancelled') return ''
  if (booking.decision_note) return booking.decision_note
  const paymentNote = (booking.payments || []).find(p => p?.admin_notes)?.admin_notes
  return paymentNote || 'Voided by management.'
}
</script>

<template>
  <div class="min-h-[82vh] bg-obsidian-950 text-ivory">
    <section class="max-w-[1440px] mx-auto px-4 sm:px-10 lg:px-16 pt-8 sm:pt-12 pb-20 space-y-8">
      <!-- Editorial Header + Minimal Underline Filter Bar -->
      <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-6 border-b border-white/15">
        <div class="pb-3 sm:pb-5">
          <p class="text-[10px] font-sans uppercase tracking-[0.28em] text-white/65">Reservations</p>
          <h1 class="font-bacasime text-3xl sm:text-4xl tracking-[0.06em] text-white leading-none mt-2">
            My Bookings
          </h1>
          <p v-if="isAuthenticated" class="font-alegreya text-[15px] text-white/70 mt-2.5">
            Confirmed reservations are non-refundable and cannot be cancelled or rescheduled by guests.
          </p>
        </div>

        <div
          v-if="isAuthenticated"
          class="flex items-center gap-6 -mb-px overflow-x-auto no-scrollbar flex-nowrap font-sans text-[11px] uppercase tracking-[0.2em]"
        >
          <button
            v-for="tab in STATUS_TABS"
            :key="tab.id"
            type="button"
            @click="selectStatusTab(tab.id)"
            class="relative pb-4 transition-colors inline-flex items-center gap-2 border-b-2 whitespace-nowrap"
            :class="statusFilter === tab.id
              ? 'text-white border-white font-semibold'
              : unseenCountForTab(tab.id) > 0
                ? 'text-white/90 border-transparent hover:text-white'
                : 'text-white/60 border-transparent hover:text-white'"
          >
            <span>{{ tab.label }}</span>
            <span
              v-if="unseenCountForTab(tab.id) > 0"
              class="px-1.5 py-0.5 rounded-none bg-white text-obsidian-950 font-sans text-[10px] font-bold leading-none tracking-normal tabular-nums"
            >
              {{ formatBadgeCount(unseenCountForTab(tab.id)) }}
            </span>
          </button>
        </div>
      </div>

      <!-- Guest Sign-In Gate -->
      <div
        v-if="!isAuthenticated"
        class="max-w-lg mx-auto my-12 bg-obsidian-900 border border-white/20 rounded-sm shadow-2xl overflow-hidden"
      >
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-300/75 to-transparent"></div>
        <div class="p-8 sm:p-12 text-center space-y-5">
          <p class="text-[10px] font-sans uppercase tracking-[0.28em] text-white/65">Table Reservations</p>
          <h2 class="font-bacasime text-2xl sm:text-3xl tracking-[0.06em] text-white">
            Sign In to View Bookings
          </h2>
          <p class="font-alegreya text-[15px] text-white/75 leading-relaxed">
            Access your table reservations, assigned table numbers, pre-ordered cuts, and official digital receipts.
          </p>
          <div class="pt-3 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              @click="emit('open-auth')"
              class="lux-btn px-7 py-3 rounded-sm bg-white text-obsidian-950 font-sans text-[11px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-200"
            >
              Sign In / Register
            </button>
            <button
              type="button"
              @click="router.push('/menu')"
              class="lux-btn px-6 py-3 rounded-sm border border-white/25 bg-white/[0.04] text-white font-sans text-[11px] uppercase tracking-[0.2em] hover:border-white/65"
            >
              Browse Menu
            </button>
          </div>
        </div>
      </div>

      <!-- Authenticated Reservations -->
      <template v-else>
        <Transition name="alert-slide">
          <div v-if="errorMessage" role="alert" class="p-4 rounded-sm bg-rose-950/60 border border-rose-400/45 text-rose-100 font-sans text-xs sm:text-sm">
            {{ errorMessage }}
          </div>
        </Transition>

        <!-- Clean Skeleton Cards matching Live Booking Rows -->
        <div v-if="isLoading" role="status" aria-label="Loading bookings" class="space-y-4">
          <div
            v-for="n in 3"
            :key="`booking-skel-${n}`"
            class="bg-white/[0.04] border border-white/15 rounded-sm p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6"
          >
            <div class="flex items-start sm:items-center gap-4 sm:gap-5 flex-1 min-w-0">
              <SkeletonBlock class="w-20 h-20 sm:w-24 sm:h-24 rounded-sm flex-shrink-0" />
              <div class="space-y-3 flex-1 min-w-0">
                <div class="flex flex-wrap items-center gap-2.5">
                  <SkeletonBlock class="h-5 w-20 rounded-none" />
                  <SkeletonBlock class="h-4 w-40" />
                </div>
                <SkeletonBlock class="h-6 w-56" />
                <div class="flex flex-wrap items-center gap-3 pt-0.5">
                  <SkeletonBlock class="h-3.5 w-28" />
                  <SkeletonBlock class="h-3.5 w-24" />
                  <SkeletonBlock class="h-3.5 w-24" />
                </div>
              </div>
            </div>
            <div class="flex md:flex-col items-center md:items-end justify-between gap-3.5 pt-4 md:pt-0 border-t md:border-t-0 border-white/10 flex-shrink-0">
              <div class="md:text-right space-y-1.5">
                <SkeletonBlock class="h-2.5 w-20 md:ml-auto" />
                <SkeletonBlock class="h-6 w-24 md:ml-auto" />
              </div>
              <SkeletonBlock class="h-9 w-40 rounded-sm" />
            </div>
          </div>
        </div>

        <div
          v-else-if="bookings.length === 0"
          class="py-20 sm:py-24 px-6 bg-white/[0.03] border border-white/15 rounded-sm flex flex-col items-center justify-center text-center"
        >
          <div class="w-12 h-12 rounded-sm border border-white/20 bg-white/[0.05] flex items-center justify-center text-white/80 mb-5">
            <CalendarX class="w-5 h-5" />
          </div>
          <h2 class="font-bacasime text-2xl sm:text-3xl text-white tracking-[0.04em]">
            {{ statusFilter === 'all' ? 'No Reservations Yet' : 'No Matching Bookings' }}
          </h2>
          <p class="mt-2 font-alegreya text-[15px] text-white/70 max-w-md leading-relaxed">
            {{ statusFilter === 'all'
              ? 'Reserve a table ahead of your evening to secure your preferred dining room and dry-aged cuts.'
              : 'There are currently no reservations listed under this status.' }}
          </p>
          <button
            v-if="statusFilter === 'all'"
            type="button"
            @click="emit('open-reserve')"
            class="lux-btn mt-7 px-7 py-3 rounded-sm bg-white text-obsidian-950 font-sans text-[11px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-200"
          >
            Make Your First Reservation
          </button>
        </div>

        <!-- Booking Cards + Pagination (5 per page) -->
        <div v-else class="space-y-6">
          <div class="space-y-4">
            <article
              v-for="b in bookings"
              :key="b.id"
              class="lux-card-hover bg-white/[0.04] border border-white/15 hover:border-white/30 hover:bg-white/[0.06] rounded-sm p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 sm:gap-6 transition-colors"
            >
              <div class="flex items-start sm:items-center gap-3.5 sm:gap-5 min-w-0">
                <!-- Dining Zone Preview Thumbnail -->
                <div class="w-16 h-16 sm:w-24 sm:h-24 rounded-sm overflow-hidden bg-obsidian-900 border border-white/20 flex-shrink-0">
                  <img
                    :src="getAreaPreviewImage(b.dining_area)"
                    :alt="b.dining_area"
                    loading="lazy"
                    decoding="async"
                    class="w-full h-full object-cover object-center"
                  />
                </div>

                <div class="space-y-2 min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span
                      class="font-sans text-[11px] font-semibold uppercase tracking-[0.16em]"
                      :class="phaseClass(b)"
                    >
                      {{ phaseLabel(b) }}
                    </span>
                    <span class="text-white/30">·</span>
                    <span class="font-mono text-xs sm:text-[13px] font-medium tracking-wider text-white/90 break-all">
                      {{ b.reservation_code }}
                    </span>
                    <span v-if="b.payments?.[0]?.payment_reference_no" class="font-mono text-xs text-white/55 break-all">
                      · {{ b.payments[0].payment_reference_no }}
                    </span>
                  </div>

                  <h2 class="font-bacasime text-xl sm:text-2xl text-white tracking-[0.02em] leading-snug">
                    {{ b.dining_area }}
                  </h2>

                  <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-sans text-xs sm:text-[13px] text-white/80">
                    <span v-if="b.attendee_name" class="inline-flex items-center gap-1.5 text-white font-medium">
                      <User class="w-3.5 h-3.5 text-white/60" />
                      <span>{{ b.attendee_name }}</span>
                    </span>
                    <span v-if="b.attendee_name" class="text-white/35">·</span>
                    <span class="tabular-nums">{{ b.reservation_date }}</span>
                    <span class="text-white/35">·</span>
                    <span class="tabular-nums">{{ b.time_slot }} ({{ b.duration_minutes }} min)</span>
                    <span class="text-white/35">·</span>
                    <span>{{ b.guest_count }} {{ b.guest_count === 1 ? 'Guest' : 'Guests' }}</span>
                    <template v-if="b.status === 'confirmed'">
                      <span class="text-white/35">·</span>
                      <span>Table <strong class="text-white font-semibold">{{ b.assigned_table }}</strong></span>
                    </template>
                  </div>

                  <div v-if="b.preordered_items?.length" class="flex items-start gap-2 font-sans text-xs text-white/70 pt-0.5">
                    <UtensilsCrossed class="w-3.5 h-3.5 text-white/55 flex-shrink-0 mt-0.5" />
                    <span class="line-clamp-1">{{ formatPreorders(b) }}</span>
                  </div>

                  <div
                    v-if="voidReasonText(b)"
                    class="mt-2 px-3.5 py-2.5 bg-rose-500/15 border border-rose-400/40 rounded-sm text-xs font-sans text-rose-100 inline-flex items-start gap-2"
                  >
                    <AlertCircle class="w-3.5 h-3.5 text-rose-300 flex-shrink-0 mt-0.5" />
                    <span><strong>Void Reason:</strong> {{ voidReasonText(b) }}</span>
                  </div>
                </div>
              </div>

              <div class="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end justify-between gap-3.5 sm:gap-4 pt-4 md:pt-0 border-t md:border-t-0 border-white/15 flex-shrink-0">
                <div class="flex items-baseline justify-between sm:block md:text-right">
                  <div class="text-[10px] font-sans uppercase tracking-[0.2em] text-white/60">
                    {{ b.status === 'cancelled' ? 'Refunded Amount' : 'Total Paid' }}
                  </div>
                  <div class="font-sans text-xl sm:text-2xl font-semibold text-white tabular-nums mt-0.5">
                    ₱{{ Number(b.total_amount || 0).toLocaleString() }}
                  </div>
                </div>

                <button
                  type="button"
                  :disabled="loadingReceipt === b.reservation_code"
                  :aria-busy="loadingReceipt === b.reservation_code"
                  @click="emit('view-receipt', b)"
                  class="lux-btn w-full sm:w-auto sm:min-w-[172px] min-h-[42px] justify-center px-4 py-2.5 rounded-sm border border-white/25 bg-white/[0.05] text-white font-sans text-[10px] font-semibold uppercase tracking-[0.18em] hover:bg-white hover:text-obsidian-950 hover:border-white inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-55 transition-colors"
                >
                  <Loader2 v-if="loadingReceipt === b.reservation_code" class="w-3.5 h-3.5 animate-spin" />
                  <Receipt v-else class="w-3.5 h-3.5" />
                  <span>{{ loadingReceipt === b.reservation_code ? 'Loading receipt...' : 'View Digital Receipt' }}</span>
                </button>
              </div>
            </article>
          </div>

          <!-- Pagination (5 per page) -->
          <div v-if="totalPages > 1" class="pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span class="font-sans text-xs text-white/65">
              Page {{ currentPage }} of {{ totalPages }}
            </span>
            <div class="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                @click="goToPage(currentPage - 1)"
                :disabled="currentPage === 1"
                class="px-3.5 py-1.5 rounded-sm border border-white/20 bg-white/[0.04] font-sans text-[10px] uppercase tracking-[0.18em] text-white/80 hover:text-white hover:border-white/50 disabled:opacity-35 transition-colors"
              >
                Prev
              </button>
              <button
                v-for="page in totalPages"
                :key="page"
                type="button"
                @click="goToPage(page)"
                class="w-8 h-8 rounded-sm border font-mono text-xs transition-colors"
                :class="page === currentPage
                  ? 'bg-white text-obsidian-950 border-white font-semibold'
                  : 'bg-white/[0.04] border-white/20 text-white/75 hover:text-white hover:border-white/50'"
              >
                {{ page }}
              </button>
              <button
                type="button"
                @click="goToPage(currentPage + 1)"
                :disabled="currentPage === totalPages"
                class="px-3.5 py-1.5 rounded-sm border border-white/20 bg-white/[0.04] font-sans text-[10px] uppercase tracking-[0.18em] text-white/80 hover:text-white hover:border-white/50 disabled:opacity-35 transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>
