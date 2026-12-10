<script setup>
import { inject, ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { X, Receipt, RotateCcw, CalendarX, UtensilsCrossed, CreditCard, Loader2 } from 'lucide-vue-next'
import api from '../../composables/useApi'
import { useAuth } from '../../composables/useAuth'
import { useAdminData } from '../../composables/useAdminData'
import { scrollToFirstError } from '../../utils/formScroll'
import { resolveSeatingPhase as computeSeatingPhase } from '../../utils/seatingPhase'
import AdminHeader from '../../components/admin/AdminHeader.vue'
import LuxSelect from '../../components/ui/LuxSelect.vue'
import SkeletonBlock from '../../components/ui/SkeletonBlock.vue'
import FormFieldMessage from '../../components/ui/FormFieldMessage.vue'
import { useFormValidation } from '../../composables/useFormValidation'

const loadingReceipt = inject('loadingReceipt')
const emit = defineEmits(['view-receipt'])

const router = useRouter()
const { logout } = useAuth()
const { stats, reservations, isLoading, loadError, loadOverview, syncAdminCache, clearAdminData } = useAdminData()

const statusFilter = ref('all')
const currentPage = ref(1)
const PAGE_SIZE = 10
const activeBooking = ref(null)
const decisionTables = ref([])
const selectedTableId = ref(null)
const actionMode = ref(null) // null | 'void'
const voidReason = ref('')
const isProcessing = ref(false)
const modalError = ref('')
const { fieldErrors, setFieldError, onFieldBlur, onFieldInput, validateAll, resetValidation } = useFormValidation()
const validateVoidReason = () => {
  const trimmed = voidReason.value.trim()
  if (!trimmed) return 'Enter a reason for voiding this reservation.'
  if (trimmed.length < 3) return `Provide a brief explanation (${trimmed.length}/3 characters minimum).`
  return ''
}
const bannerMessage = ref('')
const actionFeedback = ref('')

const FOOD_PREVIEW_SIZE = 3
const FOOD_PAGE_SIZE = 5
const showingFoodDetails = ref(false)
const foodPage = ref(0)
const foods = computed(() => activeBooking.value?.preordered_items || [])
const foodPages = computed(() => Math.ceil(foods.value.length / FOOD_PAGE_SIZE))
const visibleFoods = computed(() => {
  if (!showingFoodDetails.value) return foods.value.slice(0, FOOD_PREVIEW_SIZE)
  const start = foodPage.value * FOOD_PAGE_SIZE
  return foods.value.slice(start, start + FOOD_PAGE_SIZE)
})
const toggleFoodDetails = () => {
  foodPage.value = 0
  showingFoodDetails.value = !showingFoodDetails.value
}

const bookingModalRef = ref(null)
const closeButton = ref(null)
let opener = null

const scrollBookingModalError = async () => {
  await nextTick()
  scrollToFirstError(bookingModalRef.value)
}

const activePayment = computed(() => {
  const list = activeBooking.value?.payments || []
  return list[0] || null
})

const clockMs = ref(Date.now())
let phaseClockTimer = null
const syncPhaseClock = () => {
  clockMs.value = Date.now()
}
const handlePhaseVisibility = () => {
  if (document.visibilityState === 'visible') syncPhaseClock()
}

onMounted(async () => {
  syncPhaseClock()
  phaseClockTimer = window.setInterval(syncPhaseClock, 15000)
  window.addEventListener('focus', syncPhaseClock)
  document.addEventListener('visibilitychange', handlePhaseVisibility)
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

onUnmounted(() => {
  if (phaseClockTimer) {
    window.clearInterval(phaseClockTimer)
    phaseClockTimer = null
  }
  window.removeEventListener('focus', syncPhaseClock)
  document.removeEventListener('visibilitychange', handlePhaseVisibility)
})

const reassignTable = async () => {
  if (!activeBooking.value || isProcessing.value || !selectedTableId.value) return
  actionFeedback.value = 'Reassigning table…'
  isProcessing.value = true
  modalError.value = ''
  try {
    const response = await api.patch(`/admin/reservations/${activeBooking.value.id}/table`, {
      dining_table_id: selectedTableId.value,
    })
    activeBooking.value = response.data.data
    await loadOverview(true)
    bannerMessage.value = `Reassigned ${activeBooking.value.reservation_code} to Table ${activeBooking.value.assigned_table}.`
  } catch (error) {
    modalError.value = error?.response?.data?.message || 'Unable to reassign this booking.'
  } finally {
    isProcessing.value = false
    actionFeedback.value = ''
  }
}

const resolveSeatingPhase = (booking) => computeSeatingPhase(booking, clockMs.value)

// Reassigning is only allowed before the seating starts; voiding is allowed until the seating window ends.
const canReassign = computed(() => resolveSeatingPhase(activeBooking.value) === 'upcoming')
const canVoid = computed(() => ['upcoming', 'in_progress'].includes(resolveSeatingPhase(activeBooking.value)))

const activeTablesForDecision = computed(() => decisionTables.value)

// Omit legacy abandoned checkouts without payment rows
const submittedBookings = computed(() => reservations.value.filter(booking =>
  booking.payments?.length || !['expired', 'checkout_abandoned'].includes(booking.cancellation_reason)
))

const confirmedCountLabel = computed(() => submittedBookings.value.filter(b => b.status === 'confirmed').length)
const cancelledCountLabel = computed(() => submittedBookings.value.filter(b => b.status === 'cancelled').length)

const filteredBookings = computed(() => {
  if (statusFilter.value === 'all') return submittedBookings.value
  return submittedBookings.value.filter(booking => booking.status === statusFilter.value)
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredBookings.value.length / PAGE_SIZE)))

const paginatedBookings = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return filteredBookings.value.slice(start, start + PAGE_SIZE)
})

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

let detailVersion = 0
const loadingDetails = ref(false)
const detailsReady = ref(false)

const openBookingModal = async (booking) => {
  opener = document.activeElement
  showingFoodDetails.value = false
  foodPage.value = 0
  activeBooking.value = booking
  nextTick(() => closeButton.value?.focus())
  actionMode.value = null
  voidReason.value = ''
  modalError.value = ''
  fieldErrors.value = {}

  const version = ++detailVersion
  detailsReady.value = false
  loadingDetails.value = true
  decisionTables.value = []
  selectedTableId.value = null
  try {
    const detail = await api.get('/reservations/' + booking.reservation_code)
    if (version !== detailVersion) return
    activeBooking.value = detail.data.data
    detailsReady.value = true

    if (activeBooking.value.status !== 'confirmed') return
    const response = await api.get('/admin/free-tables', {
      params: {
        reservation_id: booking.id,
        date: booking.reservation_date,
        slot: booking.time_slot,
      },
    })
    if (version !== detailVersion) return
    decisionTables.value = response.data.data || []
    selectedTableId.value =
      decisionTables.value.find(t => t.id === activeBooking.value.dining_table_id)?.id
      || decisionTables.value[0]?.id
      || null
  } catch {
    if (version === detailVersion) {
      modalError.value = detailsReady.value
        ? 'Available tables could not be loaded. Reopen this booking to retry.'
        : 'Unable to load booking details. Close and try again.'
    }
  } finally {
    if (version === detailVersion) loadingDetails.value = false
  }
}

const closeModal = () => {
  if (isProcessing.value) return
  detailVersion++
  activeBooking.value = null
  nextTick(() => opener?.focus())
  actionMode.value = null
  voidReason.value = ''
  modalError.value = ''
  resetValidation()
}

const handleConfirmVoid = async () => {
  if (!activeBooking.value || isProcessing.value) return
  modalError.value = ''
  if (!validateAll({ reason: validateVoidReason })) {
    await scrollBookingModalError()
    return
  }
  const trimmedReason = voidReason.value.trim()

  actionFeedback.value = 'Voiding reservation…'
  isProcessing.value = true
  try {
    const bookingId = activeBooking.value.id
    const response = await api.post(`/admin/reservations/${bookingId}/void`, {
      reason: trimmedReason,
    })
    const updated = response.data.data
    const idx = reservations.value.findIndex(r => r.id === bookingId)
    if (idx >= 0) reservations.value[idx] = updated

    activeBooking.value = updated
    actionMode.value = null
    voidReason.value = ''
    syncAdminCache()
    bannerMessage.value = `Voided ${updated.reservation_code}.`
  } catch (err) {
    const serverErrors = err?.response?.data?.errors
    if (serverErrors?.reason?.[0]) {
      setFieldError('reason', serverErrors.reason[0])
    } else {
      modalError.value = err?.response?.data?.message || 'Unable to void reservation.'
    }
    await scrollBookingModalError()
  } finally {
    actionFeedback.value = ''
    isProcessing.value = false
  }
}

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
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory flex flex-col">
    <AdminHeader :inert="Boolean(activeBooking)" />

    <main :inert="Boolean(activeBooking)" class="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-10 lg:px-14 py-6 sm:py-7 space-y-6">
      <!-- Top Header & Filter Strip -->
      <div class="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-ivory/10">
        <div>
          <p class="text-[10px] font-sans uppercase tracking-[0.28em] text-ivory/50">Operations Console</p>
          <h1 class="font-bacasime text-2xl sm:text-[1.75rem] tracking-[0.14em] text-ivory uppercase leading-none mt-1.5">
            Reservations
          </h1>
        </div>

        <div class="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto no-scrollbar flex-nowrap font-sans text-[10px] uppercase tracking-[0.2em]">
          <button
            v-for="tab in [
              { id: 'all', label: `All (${submittedBookings.length})` },
              { id: 'confirmed', label: `Confirmed (${confirmedCountLabel})` },
              { id: 'cancelled', label: `Cancelled (${cancelledCountLabel})` },
            ]"
            :key="tab.id"
            @click="statusFilter = tab.id"
            class="px-3.5 py-2 border transition-colors inline-flex items-center gap-2 whitespace-nowrap flex-shrink-0"
            :class="statusFilter === tab.id
              ? 'bg-ivory/90 text-obsidian-950 border-ivory/90 font-semibold'
              : 'bg-obsidian-900 border-ivory/15 text-ivory/60 hover:text-ivory hover:border-ivory/35'"
          >
            {{ tab.label }}
          </button>
        </div>
      </div>

      <Transition name="alert-slide">
        <div v-if="loadError" role="alert" class="p-3.5 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs">
          {{ loadError }}
        </div>
      </Transition>
      <Transition name="alert-slide">
        <div v-if="bannerMessage" class="p-3.5 bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs flex items-center justify-between">
          <span>{{ bannerMessage }}</span>
          <button @click="bannerMessage = ''" class="text-emerald-300 hover:text-ivory transition-colors"><X class="w-4 h-4" /></button>
        </div>
      </Transition>

      <!-- Live KPI Summary Strip (powered by PostgreSQL vw_admin_dashboard_stats) -->
      <div v-if="isLoading && !reservations.length" class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div v-for="n in 4" :key="`kpi-skel-${n}`" class="bg-obsidian-900 border border-ivory/15 px-3 sm:px-4 py-3 sm:py-3.5 space-y-2.5 min-w-0">
          <SkeletonBlock class="h-2.5 w-24 sm:w-28" />
          <SkeletonBlock class="h-7 w-20 sm:w-24" />
        </div>
      </div>
      <div v-else class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div class="bg-obsidian-900 border border-ivory/15 px-3 sm:px-4 py-3 sm:py-3.5 min-w-0">
          <div class="text-[9px] sm:text-[10px] font-sans uppercase tracking-[0.18em] sm:tracking-[0.22em] text-ivory/50 truncate">Verified Revenue</div>
          <div class="font-mono text-lg sm:text-2xl font-semibold text-brass-300 mt-1 tabular-nums truncate">
            ₱{{ Number(stats.verified_revenue || 0).toLocaleString() }}
          </div>
        </div>
        <div class="bg-obsidian-900 border border-ivory/15 px-3 sm:px-4 py-3 sm:py-3.5 min-w-0">
          <div class="text-[9px] sm:text-[10px] font-sans uppercase tracking-[0.18em] sm:tracking-[0.22em] text-ivory/50 truncate">Confirmed Bookings</div>
          <div class="font-mono text-lg sm:text-2xl font-semibold text-emerald-300 mt-1 tabular-nums">
            {{ confirmedCountLabel }}
          </div>
        </div>
        <div class="bg-obsidian-900 border border-ivory/15 px-3 sm:px-4 py-3 sm:py-3.5 min-w-0">
          <div class="text-[9px] sm:text-[10px] font-sans uppercase tracking-[0.18em] sm:tracking-[0.22em] text-ivory/50 truncate">Voided Bookings</div>
          <div class="font-mono text-lg sm:text-2xl font-semibold text-rose-300 mt-1 tabular-nums">
            {{ cancelledCountLabel }}
          </div>
        </div>
        <div class="bg-obsidian-900 border border-ivory/15 px-3 sm:px-4 py-3 sm:py-3.5 min-w-0">
          <div class="text-[9px] sm:text-[10px] font-sans uppercase tracking-[0.18em] sm:tracking-[0.22em] text-ivory/50 truncate">Low Stock Items</div>
          <div class="font-mono text-lg sm:text-2xl font-semibold mt-1 tabular-nums" :class="stats.low_stock_count > 0 ? 'text-amber-300' : 'text-ivory'">
            {{ stats.low_stock_count }}
          </div>
        </div>
      </div>

      <!-- Structural Bookings Table / Card Skeletons -->
      <div v-if="isLoading" role="status" aria-label="Loading bookings" class="border border-ivory/15 bg-obsidian-900 overflow-hidden">
        <div class="hidden md:grid grid-cols-12 gap-4 bg-obsidian-950 border-b border-ivory/10 px-4 py-3.5 text-ivory/55 font-sans uppercase text-[10px] tracking-[0.22em]">
          <span class="col-span-2">Attending Guest</span>
          <span class="col-span-3">Zone &amp; Schedule</span>
          <span class="col-span-2">Reference</span>
          <span class="col-span-2">Total</span>
          <span class="col-span-2">Status</span>
          <span class="col-span-1 text-right">Details</span>
        </div>
        <div class="divide-y divide-ivory/10">
          <div v-for="n in 5" :key="`booking-row-skel-${n}`" class="p-4 grid grid-cols-2 md:grid-cols-12 gap-3 md:gap-4 items-center">
            <div class="md:col-span-2 space-y-1.5">
              <SkeletonBlock class="h-4 w-28" />
              <SkeletonBlock class="h-3 w-16" />
            </div>
            <div class="md:col-span-3 space-y-1.5">
              <SkeletonBlock class="h-3.5 w-36" />
              <SkeletonBlock class="h-3 w-28" />
            </div>
            <div class="md:col-span-2 space-y-1.5">
              <SkeletonBlock class="h-3.5 w-32" />
              <SkeletonBlock class="h-2.5 w-24" />
            </div>
            <div class="md:col-span-2 space-y-1.5">
              <SkeletonBlock class="h-3.5 w-20" />
              <SkeletonBlock class="h-2.5 w-12" />
            </div>
            <div class="md:col-span-2 space-y-1.5">
              <SkeletonBlock class="h-5 w-20" />
              <SkeletonBlock class="h-2.5 w-16" />
            </div>
            <div class="col-span-2 md:col-span-1 flex md:justify-end">
              <SkeletonBlock class="h-8 w-full md:w-20" />
            </div>
          </div>
        </div>
      </div>

      <div v-else-if="filteredBookings.length === 0" class="py-16 px-4 flex flex-col items-center justify-center gap-3 text-center text-xs text-ivory/55 bg-obsidian-900 border border-ivory/15">
        <CalendarX class="w-7 h-7 text-ivory/35" />
        <span class="font-sans uppercase tracking-[0.2em] text-[10px]">No bookings found</span>
      </div>

      <!-- Editorial Bookings Table -->
      <div v-else class="space-y-4">
        <div class="overflow-x-auto border border-ivory/15 bg-obsidian-900">
          <table class="booking-list w-full text-left text-xs">
            <thead class="bg-obsidian-950 border-b border-ivory/10 text-ivory/55 font-sans uppercase text-[10px] tracking-[0.22em]">
              <tr>
                <th class="px-4 py-3.5 font-medium">Attending Guest</th>
                <th class="px-4 py-3.5 font-medium">Zone &amp; Schedule</th>
                <th class="px-4 py-3.5 font-medium">Reference</th>
                <th class="px-4 py-3.5 font-medium">Total</th>
                <th class="px-4 py-3.5 font-medium">Status</th>
                <th class="px-4 py-3.5 font-medium text-right">Details</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ivory/10 text-xs">
              <tr v-for="b in paginatedBookings" :key="b.id" class="hover:bg-ivory/[0.03] transition-colors">
                <td data-label="Attending Guest" class="px-4 py-4">
                  <div class="font-alegreya text-[15px] text-ivory leading-snug">
                    {{ b.attendee_name || b.customer?.name || 'Guest' }}
                  </div>
                  <div class="text-[11px] font-mono text-ivory/55 mt-0.5">
                    {{ b.guest_count }} {{ b.guest_count === 1 ? 'Guest' : 'Guests' }}
                    <span v-if="b.customer?.name && b.attendee_name && b.customer.name !== b.attendee_name" class="text-ivory/40">
                      · Account: {{ b.customer.name }}
                    </span>
                  </div>
                </td>
                <td data-label="Zone & Schedule" class="px-4 py-4">
                  <div class="text-ivory/90">{{ b.dining_area }}</div>
                  <div class="text-[11px] font-mono text-ivory/55 mt-0.5">{{ b.reservation_date }} • {{ b.time_slot }}</div>
                </td>
                <td data-label="Reference" class="px-4 py-4 font-mono text-[11px]">
                  <div class="text-ivory/85">{{ b.reservation_code }}</div>
                  <div v-if="b.payments?.[0]?.payment_reference_no" class="text-[10px] text-ivory/50 mt-0.5">
                    {{ b.payments[0].payment_reference_no }}
                  </div>
                </td>
                <td data-label="Total" class="px-4 py-4 font-mono text-[11px] tabular-nums">
                  <div class="text-brass-300 font-semibold">₱{{ Number(b.total_amount).toLocaleString() }}</div>
                  <div v-if="b.payments?.[0]" class="text-[10px] text-ivory/50 uppercase mt-0.5">
                    {{ b.payments[0].payment_method }}
                  </div>
                </td>
                <td data-label="Status" class="px-4 py-4">
                  <span class="inline-block px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider border" :class="phaseClass(b)">
                    {{ phaseLabel(b) }}
                  </span>
                  <div v-if="b.status === 'confirmed'" class="text-[10px] font-mono text-ivory/65 mt-1.5">
                    Table {{ b.assigned_table }}
                  </div>
                  <p v-else-if="b.decision_note" class="text-[11px] text-rose-200/80 mt-1.5 max-w-[220px] truncate" :title="b.decision_note">
                    {{ b.decision_note }}
                  </p>
                </td>
                <td class="px-4 py-4 text-right">
                  <button
                    :disabled="loadingDetails && activeBooking?.id === b.id"
                    @click="openBookingModal(b)"
                    class="lux-btn w-full md:w-auto min-w-[84px] px-3.5 py-2 md:py-1.5 border border-ivory/25 text-ivory/80 font-sans text-[10px] uppercase tracking-[0.2em] hover:border-ivory/70 hover:text-ivory inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                    :aria-busy="loadingDetails && activeBooking?.id === b.id"
                  >
                    <Loader2 v-if="loadingDetails && activeBooking?.id === b.id" class="w-3 h-3 animate-spin" />
                    <span>{{ loadingDetails && activeBooking?.id === b.id ? 'Loading...' : 'Inspect' }}</span>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pagination (10 rows per page) -->
        <div v-if="totalPages > 1" class="pt-1 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <span class="text-ivory/55">
            Page {{ currentPage }} of {{ totalPages }} ({{ filteredBookings.length }} bookings)
          </span>
          <div class="flex items-center gap-1.5">
            <button
              @click="goToPage(currentPage - 1)"
              :disabled="currentPage === 1"
              class="px-3 py-1.5 border border-ivory/20 bg-obsidian-900 font-sans text-[10px] uppercase tracking-[0.18em] text-ivory/65 hover:text-ivory hover:border-ivory/50 disabled:opacity-35 transition-colors"
            >
              Prev
            </button>
            <button
              v-for="page in totalPages"
              :key="page"
              @click="goToPage(page)"
              class="w-8 h-8 border transition-colors"
              :class="page === currentPage
                ? 'bg-ivory/90 text-obsidian-950 border-ivory/90 font-semibold'
                : 'bg-obsidian-900 border-ivory/20 text-ivory/65 hover:text-ivory hover:border-ivory/50'"
            >
              {{ page }}
            </button>
            <button
              @click="goToPage(currentPage + 1)"
              :disabled="currentPage === totalPages"
              class="px-3 py-1.5 border border-ivory/20 bg-obsidian-900 font-sans text-[10px] uppercase tracking-[0.18em] text-ivory/65 hover:text-ivory hover:border-ivory/50 disabled:opacity-35 transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </main>

    <!-- Booking Detail Modal -->
    <Transition name="lux-modal">
      <div
        v-if="activeBooking"
        role="dialog"
        aria-modal="true"
        aria-label="Booking details"
        class="fixed inset-0 z-50 flex items-center justify-center sm:p-4 bg-obsidian-950/85 backdrop-blur-sm"
        @keydown.esc.stop="closeModal"
        @click.self="closeModal"
      >
        <div ref="bookingModalRef" class="lux-modal-panel w-full max-w-4xl bg-obsidian-900 border border-ivory/15 shadow-2xl overflow-hidden h-[100dvh] sm:h-auto sm:max-h-[92dvh] flex flex-col">
          <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-400/70 to-transparent flex-shrink-0"></div>

          <!-- Modal Header -->
          <div class="px-6 py-4 border-b border-ivory/10 flex items-center justify-between gap-3 flex-shrink-0">
            <div class="min-w-0 flex flex-wrap items-center gap-x-4 gap-y-2">
              <div>
                <h2 class="font-alegreya text-2xl leading-tight">{{ activeBooking.attendee_name || activeBooking.customer?.name || 'Guest' }}</h2>
                <p class="font-mono text-xs text-ivory/65">{{ activeBooking.reservation_code }}</p>
              </div>
              <span class="px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider border" :class="phaseClass(activeBooking)">
                {{ phaseLabel(activeBooking) }}
              </span>
            </div>
            <button ref="closeButton" aria-label="Close" @click="closeModal" class="text-ivory/55 hover:text-ivory p-1 transition-colors">
              <X class="w-4 h-4" />
            </button>
          </div>

          <p v-if="actionFeedback" role="status" class="sr-only">{{ actionFeedback }}</p>
          <Transition name="alert-slide">
            <p v-if="modalError" role="alert" :data-error="true" class="px-6 py-3 bg-rose-950/50 border-b border-rose-500/35 text-xs text-rose-200">{{ modalError }}</p>
          </Transition>

          <div v-if="loadingDetails" role="status" aria-label="Loading booking details" class="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
            <div class="md:col-span-7 space-y-5">
              <div class="border-b border-ivory/15 pb-4 space-y-2">
                <SkeletonBlock class="h-2.5 w-28" />
                <SkeletonBlock class="h-4 w-48" />
                <SkeletonBlock class="h-3 w-40" />
              </div>
              <div class="border-b border-ivory/15 pb-4 space-y-2">
                <SkeletonBlock class="h-2.5 w-28" />
                <SkeletonBlock class="h-4 w-44" />
                <SkeletonBlock class="h-3 w-52" />
              </div>
              <div class="space-y-2.5">
                <SkeletonBlock class="h-4 w-32" />
                <SkeletonBlock class="h-16 w-full" />
              </div>
            </div>
            <div class="md:col-span-5 space-y-4">
              <div class="p-4 bg-obsidian-950 border border-ivory/15 space-y-3">
                <SkeletonBlock class="h-3 w-28" />
                <SkeletonBlock class="h-3 w-full" />
                <SkeletonBlock class="h-3 w-5/6" />
                <SkeletonBlock class="h-4 w-full" />
              </div>
              <SkeletonBlock class="h-10 w-full" />
              <SkeletonBlock class="h-10 w-full" />
            </div>
          </div>

          <div v-else-if="detailsReady" class="detail-scroll min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6">
            <div class="grid grid-cols-1 md:grid-cols-12 gap-6 text-sm items-start">
            <!-- Left Column: Guest, Schedule & Pre-Order -->
            <div class="md:col-span-7 min-w-0 space-y-5">
              <div class="border-b border-ivory/15 pb-4 space-y-1">
                <div class="text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/50">Guest Information</div>
                <div class="font-alegreya text-base text-ivory break-words pt-0.5">
                  Attending: <span class="font-semibold">{{ activeBooking.attendee_name || activeBooking.customer?.name || 'Guest' }}</span>
                </div>
                <div v-if="activeBooking.customer?.name && activeBooking.attendee_name && activeBooking.customer.name !== activeBooking.attendee_name" class="text-xs text-ivory/65">
                  Account Holder: {{ activeBooking.customer.name }}
                </div>
                <div class="font-mono text-[11px] text-ivory/60">
                  {{ activeBooking.guest_count }} {{ activeBooking.guest_count === 1 ? 'Guest' : 'Guests' }} • {{ activeBooking.customer?.phone || 'No phone' }}
                </div>
                <div class="font-mono text-[11px] text-ivory/55 break-words">{{ activeBooking.customer?.email }}</div>
              </div>

              <div class="border-b border-ivory/15 pb-4 space-y-1">
                <div class="text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/50">Zone &amp; Schedule</div>
                <div class="font-alegreya text-[15px] text-ivory break-words pt-0.5">{{ activeBooking.dining_area }}</div>
                <div class="font-mono text-[11px] text-ivory/60">{{ activeBooking.reservation_date }} @ {{ activeBooking.time_slot }} ({{ activeBooking.duration_minutes || 120 }} min)</div>
                <div class="font-mono text-[11px] text-brass-300 pt-0.5">
                  Table: <span class="font-semibold">{{ activeBooking.assigned_table }}</span>
                </div>
                <div v-if="activeBooking.special_requests" class="text-[11px] text-brass-300/90 pt-1 leading-relaxed break-words whitespace-pre-wrap">
                  Note: {{ activeBooking.special_requests }}
                </div>
              </div>

              <section class="space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <h3 class="font-alegreya text-lg text-ivory">Pre-Ordered Food</h3>
                  <span v-if="activeBooking.preordered_items?.length" class="text-[10px] font-mono text-ivory/50">
                    {{ activeBooking.preordered_items.length }} {{ activeBooking.preordered_items.length === 1 ? 'item' : 'items' }}
                  </span>
                </div>
                <div v-if="activeBooking.preordered_items?.length" id="booking-food-list" class="space-y-2.5 bg-obsidian-950 border border-ivory/10 p-3.5">
                  <div
                    v-for="meal in visibleFoods"
                    :key="meal.id"
                    class="text-sm pb-2.5 border-b border-ivory/10 last:border-b-0 last:pb-0"
                  >
                    <div class="flex justify-between gap-2 text-ivory">
                      <span class="break-words"><strong class="text-brass-300 font-mono">{{ meal.quantity }}x</strong> {{ meal.item_name }}</span>
                      <span class="font-mono text-brass-300 flex-shrink-0">₱{{ Number(meal.subtotal).toLocaleString() }}</span>
                    </div>
                    <div v-if="meal.cooking_preference || meal.special_instructions" class="text-[10px] text-emerald-300/90 font-mono break-words mt-0.5">
                      {{ [meal.cooking_preference, meal.special_instructions].filter(Boolean).join(' • ') }}
                    </div>
                  </div>
                </div>
                <div v-else class="flex items-center gap-2 p-3.5 bg-obsidian-950 border border-ivory/10">
                  <UtensilsCrossed class="w-4 h-4 text-ivory/35" />
                  <span class="text-xs text-ivory/55 italic">Table reservation only (no pre-ordered food)</span>
                </div>
                <div v-if="foods.length > FOOD_PREVIEW_SIZE" class="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    class="food-control text-brass-300"
                    aria-controls="booking-food-list"
                    :aria-expanded="showingFoodDetails"
                    @click="toggleFoodDetails"
                  >
                    {{ showingFoodDetails ? 'Show less' : `View all ${foods.length} items` }}
                  </button>
                  <nav v-if="showingFoodDetails && foodPages > 1" aria-label="Pre-order pages" class="flex items-center gap-2">
                    <button class="food-control" type="button" :disabled="foodPage === 0" @click="foodPage--">Previous</button>
                    <span aria-live="polite" class="font-mono text-xs">{{ foodPage + 1 }} / {{ foodPages }}</span>
                    <button class="food-control" type="button" :disabled="foodPage + 1 >= foodPages" @click="foodPage++">Next</button>
                  </nav>
                </div>
              </section>
            </div>

            <!-- Right Column: Payment Summary & Management Actions -->
            <div class="md:col-span-5 min-w-0 space-y-4">
              <section aria-label="Payment summary" class="p-4 bg-obsidian-950 border border-ivory/15 space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/50">Payment Summary</span>
                  <span v-if="activePayment" class="inline-flex items-center gap-1 text-[10px] font-mono uppercase text-brass-300">
                    <CreditCard class="w-3 h-3" />
                    {{ activePayment.payment_method }}
                  </span>
                </div>

                <div class="space-y-1.5 font-mono text-[11px]">
                  <div v-if="activePayment?.receipt_number" class="flex justify-between gap-2 text-ivory/75">
                    <span>Receipt No.</span>
                    <span class="text-ivory">{{ activePayment.receipt_number }}</span>
                  </div>
                  <div v-if="activePayment?.payment_reference_no" class="flex justify-between gap-2 text-ivory/75">
                    <span>Payment Ref.</span>
                    <span class="text-ivory">{{ activePayment.payment_reference_no }}</span>
                  </div>
                  <div v-if="activePayment" class="flex justify-between gap-2 text-ivory/75">
                    <span>Payment Status</span>
                    <span :class="activePayment.status === 'refunded' ? 'text-rose-300' : 'text-emerald-300'" class="uppercase font-semibold">
                      {{ activePayment.status === 'refunded' ? 'Refunded' : 'Paid' }}
                    </span>
                  </div>
                  <div class="pt-2 border-t border-ivory/10 flex justify-between text-ivory/60">
                    <span>Table Charge</span>
                    <span>₱{{ Number(activeBooking.table_deposit_amount || 0).toLocaleString() }}</span>
                  </div>
                  <div class="flex justify-between text-ivory/60">
                    <span>Pre-Order Total</span>
                    <span>₱{{ Number(activeBooking.meal_deposit_amount || 0).toLocaleString() }}</span>
                  </div>
                  <div class="flex justify-between text-brass-300 font-semibold text-xs pt-2 border-t border-ivory/10">
                    <span>Total Amount</span>
                    <span>₱{{ Number(activeBooking.total_amount).toLocaleString() }}</span>
                  </div>
                </div>
              </section>

              <!-- Inline Mandatory-Reason Void Confirmation -->
              <Transition name="panel-reveal">
              <section v-if="actionMode === 'void'" class="p-4 bg-rose-950/25 border border-rose-500/45 space-y-3">
                <div :data-error="Boolean(fieldErrors.reason)">
                  <label for="admin-void-reason" class="block text-[10px] font-sans uppercase tracking-[0.22em] text-rose-300 mb-1.5">
                    Void Reason <span class="text-rose-400">*</span>
                  </label>
                  <textarea
                    id="admin-void-reason"
                    v-model="voidReason"
                    rows="3"
                    :aria-invalid="Boolean(fieldErrors.reason)"
                    aria-describedby="admin-void-reason-msg"
                    placeholder="Enter the reason for voiding this reservation (required)..."
                    @blur="onFieldBlur('reason', validateVoidReason)"
                    @input="onFieldInput('reason', validateVoidReason)"
                    class="w-full bg-obsidian-950 border px-3 py-2 text-base sm:text-xs text-ivory placeholder:text-ivory/35 focus:outline-none transition-colors"
                    :class="fieldErrors.reason ? 'border-rose-500 ring-1 ring-rose-500/50' : 'border-rose-500/40 focus:border-rose-400'"
                  ></textarea>
                  <FormFieldMessage
                    id="admin-void-reason-msg"
                    :error="fieldErrors.reason"
                    helper="Voiding frees the assigned table, restores pre-ordered stock, and marks the payment as refunded."
                  />
                </div>

                <div class="flex justify-end gap-2">
                  <button
                    type="button"
                    @click="actionMode = null; voidReason = ''; modalError = ''; resetValidation()"
                    :disabled="isProcessing"
                    class="lux-btn px-3 py-2 text-[10px] font-sans uppercase tracking-[0.2em] text-ivory/65 hover:text-ivory"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    @click="handleConfirmVoid"
                    :disabled="isProcessing"
                    class="lux-btn px-4 py-2 bg-rose-600 text-ivory font-sans text-[10px] font-semibold uppercase tracking-[0.2em] hover:bg-rose-500 inline-flex items-center gap-1.5 disabled:opacity-50"
                    :aria-busy="actionFeedback === 'Voiding reservation…'"
                  >
                    <Loader2 v-if="actionFeedback === 'Voiding reservation…'" class="w-3.5 h-3.5 animate-spin" />
                    <span>{{ actionFeedback === 'Voiding reservation…' ? 'Voiding...' : 'Confirm Void' }}</span>
                  </button>
                </div>
              </section>
              </Transition>

              <!-- Reassign Table (Upcoming Confirmed Only — before seating starts) -->
              <section v-if="!actionMode && canReassign" class="p-4 bg-obsidian-950 border border-ivory/15 space-y-2.5">
                <label class="block text-[10px] font-sans uppercase tracking-[0.2em] text-ivory/55">
                  Reassign Table (Same Zone)
                </label>
                <LuxSelect
                  v-model="selectedTableId"
                  aria-label="Reassignment table"
                  placeholder="Choose table"
                  :options="activeTablesForDecision.map(t => ({ value: t.id, label: `${t.table_number} (${t.min_capacity}-${t.max_capacity} guests)` }))"
                />
                <button
                  type="button"
                  :disabled="isProcessing || !selectedTableId || selectedTableId === activeBooking.dining_table_id"
                  @click="reassignTable"
                  class="lux-btn w-full border border-ivory/25 px-3 py-2 text-[10px] font-sans uppercase tracking-[0.2em] text-ivory/85 hover:border-ivory/65 hover:text-ivory inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
                  :aria-busy="actionFeedback === 'Reassigning table…'"
                >
                  <Loader2 v-if="actionFeedback === 'Reassigning table…'" class="w-3.5 h-3.5 animate-spin" />
                  <span>{{ actionFeedback === 'Reassigning table…' ? 'Reassigning table...' : 'Reassign Table' }}</span>
                </button>
              </section>

              <!-- Voided Details Box -->
              <div v-if="activeBooking.status === 'cancelled'" class="p-4 bg-rose-950/30 border border-rose-500/35 space-y-1 text-xs">
                <div class="text-[10px] font-sans uppercase tracking-[0.2em] text-rose-300 font-semibold">Voided Reservation</div>
                <p class="text-ivory/85 leading-relaxed">{{ activeBooking.decision_note || activePayment?.admin_notes || 'Voided by management.' }}</p>
                <p v-if="activeBooking.cancelled_at" class="font-mono text-[10px] text-ivory/50 pt-1">
                  Voided at {{ new Date(activeBooking.cancelled_at).toLocaleString() }}
                </p>
              </div>

              <!-- Action Buttons -->
              <div v-if="!actionMode" class="space-y-2.5">
                <button
                  type="button"
                  :disabled="loadingReceipt === activeBooking.reservation_code"
                  :aria-busy="loadingReceipt === activeBooking.reservation_code"
                  @click="emit('view-receipt', activeBooking)"
                  class="lux-btn w-full py-2.5 border border-ivory/25 text-ivory/85 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:border-ivory/65 hover:text-ivory inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Loader2 v-if="loadingReceipt === activeBooking.reservation_code" class="w-3.5 h-3.5 animate-spin" />
                  <Receipt v-else class="w-3.5 h-3.5" />
                  <span>{{ loadingReceipt === activeBooking.reservation_code ? 'Loading receipt...' : 'View Digital Receipt' }}</span>
                </button>

                <button
                  v-if="canVoid"
                  type="button"
                  @click="actionMode = 'void'; modalError = ''; resetValidation()"
                  :disabled="isProcessing"
                  class="lux-btn w-full py-2.5 border border-rose-500/45 text-rose-300 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:bg-rose-500/10 hover:border-rose-400/70 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <RotateCcw class="w-3.5 h-3.5" />
                  <span>Void Reservation</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.food-control {
  min-height: 2.5rem;
  padding-inline: .5rem;
  font-size: .8125rem;
}
.food-control:disabled { opacity: .35; }
.detail-scroll {
  overflow-wrap: anywhere;
  scrollbar-color: #74684e transparent;
}
.detail-scroll :is(input, textarea) {
  font-size: 1rem;
}
.detail-scroll button:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}
@media (max-width: 767px) {
  .booking-list thead {
    position: absolute;
    width: 1px;
    height: 1px;
    clip-path: inset(50%);
    overflow: hidden;
  }
  .booking-list tbody, .booking-list tr { display: block; }
  .booking-list tbody tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: start;
    gap: .85rem;
    padding: 1rem;
  }
  .booking-list td { padding: 0; overflow-wrap: anywhere; }
  .booking-list td:last-child { grid-column: 1 / -1; text-align: left; }
  .booking-list td[data-label]::before {
    display: block;
    content: attr(data-label);
    margin-bottom: .2rem;
    font: .65rem sans-serif;
    text-transform: uppercase;
    letter-spacing: .12em;
    color: #b4afa4;
  }
  .booking-list td:last-child button { min-height: 2.625rem; }
}
</style>
