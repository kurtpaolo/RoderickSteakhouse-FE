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
  if (phase === 'voided') return 'bg-rose-500/10 text-rose-300 border-rose-500/40'
  if (phase === 'completed') return 'bg-ivory/5 text-ivory/65 border-ivory/25'
  if (phase === 'in_progress') return 'bg-brass-400/15 text-brass-200 border-brass-400/45'
  return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/35'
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
    <section class="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-14 pt-10 sm:pt-12 pb-20 space-y-8">
      <!-- Editorial Header + Minimal Underline Filter Bar -->
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-5 border-b border-ivory/10">
        <div>
          <h1 class="font-bacasime text-3xl sm:text-4xl tracking-[0.06em] uppercase text-white leading-none">
            My Bookings
          </h1>
          <p v-if="isAuthenticated" class="font-alegreya text-sm text-ivory/55 mt-2">
            Confirmed reservations are non-refundable and cannot be cancelled or rescheduled by guests.
          </p>
        </div>

        <div
          v-if="isAuthenticated"
          class="flex flex-wrap items-center gap-5 sm:gap-7 font-sans text-[11px] uppercase tracking-[0.2em]"
        >
          <button
            v-for="tab in STATUS_TABS"
            :key="tab.id"
            type="button"
            @click="selectStatusTab(tab.id)"
            class="relative py-2 transition-colors inline-flex items-center gap-2 border-b-[1.5px]"
            :class="statusFilter === tab.id
              ? 'text-ivory border-brass-300 font-medium'
              : unseenCountForTab(tab.id) > 0
                ? 'text-brass-200 border-transparent hover:text-ivory'
                : 'text-ivory/50 border-transparent hover:text-ivory'"
          >
            <span>{{ tab.label }}</span>
            <span
              v-if="unseenCountForTab(tab.id) > 0"
              class="px-1.5 py-0.5 rounded-sm bg-brass-300 text-obsidian-950 font-mono text-[9px] font-bold leading-none tracking-normal"
            >
              {{ formatBadgeCount(unseenCountForTab(tab.id)) }}
            </span>
          </button>
        </div>
      </div>

      <!-- Guest Sign-In Gate -->
      <div
        v-if="!isAuthenticated"
        class="max-w-lg mx-auto my-12 bg-obsidian-900/60 border border-ivory/10 rounded-sm shadow-2xl overflow-hidden"
      >
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-400/60 to-transparent"></div>
        <div class="p-8 sm:p-12 text-center space-y-5">
          <p class="text-[10px] font-sans uppercase tracking-[0.28em] text-brass-300/80">Patron Access</p>
          <h2 class="font-bacasime text-2xl sm:text-3xl tracking-[0.08em] uppercase text-white">
            Sign In to View Bookings
          </h2>
          <p class="font-alegreya text-base text-ivory/65 leading-relaxed">
            Access your table reservations, assigned table numbers, pre-ordered cuts, and official digital receipts.
          </p>
          <div class="pt-3 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              @click="emit('open-auth')"
              class="lux-btn px-7 py-3 bg-ivory/95 text-obsidian-950 border border-ivory/95 font-sans text-[11px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-300 hover:border-brass-300"
            >
              Sign In / Register
            </button>
            <button
              type="button"
              @click="router.push('/menu')"
              class="lux-btn px-6 py-3 border border-ivory/25 text-ivory/80 font-sans text-[11px] uppercase tracking-[0.2em] hover:border-ivory/65 hover:text-ivory"
            >
              Browse Menu
            </button>
          </div>
        </div>
      </div>

      <!-- Authenticated Reservations Ledger -->
      <template v-else>
        <Transition name="alert-slide">
          <div v-if="errorMessage" role="alert" class="p-4 bg-rose-950/50 border border-rose-500/40 text-rose-200 font-alegreya text-sm">
            {{ errorMessage }}
          </div>
        </Transition>

        <!-- Clean architectural card skeletons matching live booking cards -->
        <div v-if="isLoading" role="status" aria-label="Loading bookings" class="space-y-4">
          <div
            v-for="n in 3"
            :key="`booking-skel-${n}`"
            class="bg-obsidian-900/55 border border-ivory/10 rounded-sm p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6"
          >
            <div class="space-y-3 flex-1 min-w-0">
              <div class="flex flex-wrap items-center gap-2.5">
                <SkeletonBlock class="h-4 w-44" />
                <SkeletonBlock class="h-5 w-20" />
                <SkeletonBlock class="h-3.5 w-28" />
              </div>
              <SkeletonBlock class="h-6 w-52" />
              <div class="flex flex-wrap items-center gap-3 pt-0.5">
                <SkeletonBlock class="h-3.5 w-28" />
                <SkeletonBlock class="h-3.5 w-24" />
                <SkeletonBlock class="h-3.5 w-28" />
                <SkeletonBlock class="h-3.5 w-20" />
              </div>
            </div>
            <div class="flex md:flex-col items-center md:items-end justify-between gap-3.5 pt-4 md:pt-0 border-t md:border-t-0 border-ivory/10 flex-shrink-0">
              <div class="md:text-right space-y-1.5">
                <SkeletonBlock class="h-2.5 w-20 md:ml-auto" />
                <SkeletonBlock class="h-6 w-24 md:ml-auto" />
              </div>
              <SkeletonBlock class="h-9 w-40" />
            </div>
          </div>
        </div>

        <div
          v-else-if="bookings.length === 0"
          class="py-20 sm:py-24 px-6 bg-obsidian-900/40 border border-ivory/10 rounded-sm flex flex-col items-center justify-center text-center"
        >
          <div class="w-12 h-12 rounded-none border border-ivory/15 bg-obsidian-950/70 flex items-center justify-center text-brass-300/80 mb-5">
            <CalendarX class="w-5 h-5" />
          </div>
          <h2 class="font-bacasime text-2xl sm:text-3xl text-white tracking-[0.04em]">
            {{ statusFilter === 'all' ? 'No Reservations Yet' : 'No Matching Bookings' }}
          </h2>
          <p class="mt-2 font-alegreya text-base text-ivory/60 max-w-md leading-relaxed">
            {{ statusFilter === 'all'
              ? 'Reserve a table ahead of your evening to secure your preferred dining room and dry-aged cuts.'
              : 'There are currently no reservations listed under this status.' }}
          </p>
          <button
            v-if="statusFilter === 'all'"
            type="button"
            @click="emit('open-reserve')"
            class="lux-btn mt-7 px-7 py-3 bg-ivory/95 text-obsidian-950 border border-ivory/95 font-sans text-[11px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-300 hover:border-brass-300"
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
              class="lux-card-hover bg-obsidian-900/55 border border-ivory/10 rounded-sm p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6"
            >
              <div class="space-y-2.5 min-w-0">
                <div class="flex flex-wrap items-center gap-2.5">
                  <span class="font-mono text-sm font-semibold tracking-wider text-white">
                    {{ b.reservation_code }}
                  </span>
                  <span
                    class="px-2.5 py-0.5 rounded-sm text-[10px] font-sans uppercase tracking-[0.16em] border"
                    :class="phaseClass(b)"
                  >
                    {{ phaseLabel(b) }}
                  </span>
                  <span v-if="b.payments?.[0]?.payment_reference_no" class="font-mono text-[11px] text-ivory/50">
                    {{ b.payments[0].payment_reference_no }}
                  </span>
                </div>

                <div class="font-bacasime text-xl sm:text-2xl text-ivory tracking-[0.02em] leading-snug">
                  {{ b.dining_area }}
                </div>

                <div class="flex flex-wrap items-center gap-x-3 gap-y-1 font-alegreya text-sm sm:text-[15px] text-ivory/70">
                  <span v-if="b.attendee_name" class="inline-flex items-center gap-1.5 text-ivory/85">
                    <User class="w-3.5 h-3.5 text-brass-300/80" />
                    <span>{{ b.attendee_name }}</span>
                  </span>
                  <span v-if="b.attendee_name" class="text-ivory/30">·</span>
                  <span>{{ b.reservation_date }}</span>
                  <span class="text-ivory/30">·</span>
                  <span>{{ b.time_slot }} · {{ b.duration_minutes }} min</span>
                  <span class="text-ivory/30">·</span>
                  <span>{{ b.guest_count }} {{ b.guest_count === 1 ? 'Guest' : 'Guests' }}</span>
                  <template v-if="b.status === 'confirmed'">
                    <span class="text-ivory/30">·</span>
                    <span>Table <strong class="text-ivory font-medium">{{ b.assigned_table }}</strong></span>
                  </template>
                </div>

                <div v-if="b.preordered_items?.length" class="flex items-start gap-2 font-alegreya text-sm text-ivory/60 pt-0.5">
                  <UtensilsCrossed class="w-3.5 h-3.5 text-brass-300/80 flex-shrink-0 mt-1" />
                  <span class="truncate">{{ formatPreorders(b) }}</span>
                </div>

                <div
                  v-if="voidReasonText(b)"
                  class="mt-2 px-3.5 py-2.5 bg-rose-950/30 border border-rose-500/30 rounded-sm text-xs font-alegreya text-rose-200 inline-flex items-start gap-2"
                >
                  <AlertCircle class="w-3.5 h-3.5 text-rose-300 flex-shrink-0 mt-0.5" />
                  <span><strong>Void Reason:</strong> {{ voidReasonText(b) }}</span>
                </div>
              </div>

              <div class="flex md:flex-col items-center md:items-end justify-between gap-4 pt-4 md:pt-0 border-t md:border-t-0 border-ivory/10 flex-shrink-0">
                <div class="md:text-right">
                  <div class="text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/45">
                    {{ b.status === 'cancelled' ? 'Refunded Amount' : 'Total Paid' }}
                  </div>
                  <div class="font-alegreya text-xl sm:text-2xl text-ivory tabular-nums mt-0.5">
                    ₱{{ Number(b.total_amount || 0).toLocaleString() }}
                  </div>
                </div>

                <button
                  type="button"
                  :disabled="loadingReceipt === b.reservation_code"
                  :aria-busy="loadingReceipt === b.reservation_code"
                  @click="emit('view-receipt', b)"
                  class="lux-btn min-w-[168px] justify-center px-4 py-2 border border-ivory/25 text-ivory/85 font-sans text-[10px] uppercase tracking-[0.18em] hover:border-ivory/70 hover:text-ivory inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-55"
                >
                  <Loader2 v-if="loadingReceipt === b.reservation_code" class="w-3.5 h-3.5 animate-spin" />
                  <Receipt v-else class="w-3.5 h-3.5" />
                  <span>{{ loadingReceipt === b.reservation_code ? 'Loading receipt...' : 'View Digital Receipt' }}</span>
                </button>
              </div>
            </article>
          </div>

          <!-- Pagination (5 per page) -->
          <div v-if="totalPages > 1" class="pt-4 border-t border-ivory/10 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span class="font-alegreya text-sm text-ivory/55">
              Page {{ currentPage }} of {{ totalPages }}
            </span>
            <div class="flex items-center gap-1.5">
              <button
                type="button"
                @click="goToPage(currentPage - 1)"
                :disabled="currentPage === 1"
                class="px-3.5 py-1.5 border border-ivory/15 bg-obsidian-900/60 font-sans text-[10px] uppercase tracking-[0.18em] text-ivory/65 hover:text-ivory hover:border-ivory/45 disabled:opacity-35 transition-colors"
              >
                Prev
              </button>
              <button
                v-for="page in totalPages"
                :key="page"
                type="button"
                @click="goToPage(page)"
                class="w-8 h-8 border font-mono text-xs transition-colors"
                :class="page === currentPage
                  ? 'bg-ivory/95 text-obsidian-950 border-ivory/95 font-semibold'
                  : 'bg-obsidian-900/60 border-ivory/15 text-ivory/65 hover:text-ivory hover:border-ivory/45'"
              >
                {{ page }}
              </button>
              <button
                type="button"
                @click="goToPage(currentPage + 1)"
                :disabled="currentPage === totalPages"
                class="px-3.5 py-1.5 border border-ivory/15 bg-obsidian-900/60 font-sans text-[10px] uppercase tracking-[0.18em] text-ivory/65 hover:text-ivory hover:border-ivory/45 disabled:opacity-35 transition-colors"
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
