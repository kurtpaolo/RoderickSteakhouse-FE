<script setup>
import { bookingRows } from '../../utils/skeletonLayout'
import { inject, ref, computed, watch, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { X, Receipt, Check, Ban, ZoomIn, RotateCcw, CalendarX, FileImage, UtensilsCrossed, Scale, Loader2 } from 'lucide-vue-next'
import api from '../../composables/useApi'
import { useAuth } from '../../composables/useAuth'
import { useAdminData } from '../../composables/useAdminData'
import { scrollToFirstError } from '../../utils/formScroll'
import { reviewLabel, activityLabel, bookingDecision } from '../../utils/bookingReview'
import AdminHeader from '../../components/admin/AdminHeader.vue'
const loadingReceipt = inject('loadingReceipt')
const emit = defineEmits(['view-receipt'])
import LuxSelect from '../../components/ui/LuxSelect.vue'

const router = useRouter()
const { logout } = useAuth()
const { reservations, isLoading, loadError, loadOverview, syncAdminCache, clearAdminData } = useAdminData()

const statusFilter = ref('all')
const currentPage = ref(1)
const PAGE_SIZE = 10
const activeBooking = ref(null)
const decisionTables = ref([])
const selectedTableId = ref(null)
const actionMode = ref(null) // null | 'reject' | 'void'
const rejectReason = ref('')
const voidReason = ref('Voided by management.')
const requestResponseNote = ref('')
const isProcessing = ref(false)
const modalError = ref('')
const fieldErrors = ref({})
const bannerMessage = ref('')

const zoomedProofUrl = ref(null)
const brokenProofs = ref({})
const payoutReference = ref('')
const actionFeedback = ref('')
const FOOD_PREVIEW_SIZE = 2
const FOOD_PAGE_SIZE = 4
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
const activePaymentIndex = ref(0)
const selectPayment = index => { activePaymentIndex.value = index }
const refundTotal = computed(() => Number(activeBooking.value?.payment_summary?.credit || 0)
  + (activeBooking.value?.payments || []).filter(payment => payment.status === 'pending_verification')
    .reduce((sum, payment) => sum + Number(payment.amount), 0))
const bookingModalRef = ref(null)
const closeButton = ref(null)
let opener = null

const scrollBookingModalError = async () => {
  await nextTick()
  scrollToFirstError(bookingModalRef.value)
}

const isPdfUrl = (url) => Boolean(url && /\.pdf(\?|$)/i.test(url))

const activePayment = computed(() => {
  const list = activeBooking.value?.payments || []
  return list[activePaymentIndex.value] || list[0] || null
})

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

const pendingRequestFor = (booking) => {
  const latest = booking?.requests?.[0]
  return (booking?.requests || []).find(r => r.status === 'pending')
    || (booking?.review_status === 'pending_verification' && latest?.request_type === 'refund' && latest.status === 'approved' ? latest : null)
}

const activePendingRequest = computed(() => pendingRequestFor(activeBooking.value))

const reassignTable = async () => {
  if (!activeBooking.value || isProcessing.value || !selectedTableId.value) return
  actionFeedback.value = 'Reassigning table…'
  isProcessing.value = true
  modalError.value = ''
  try {
    const response = await api.patch(`/admin/reservations/${activeBooking.value.id}/table`, { dining_table_id: selectedTableId.value })
    activeBooking.value = response.data.data
    await loadOverview(true)
    bannerMessage.value = `Reassigned ${activeBooking.value.reservation_code}.`
  } catch (error) { modalError.value = error?.response?.data?.message || 'Unable to reassign this booking.' }
  finally { isProcessing.value = false; actionFeedback.value = '' }
}

const upcomingConfirmed = computed(() => activeBooking.value?.status === 'confirmed'
  && new Date(activeBooking.value.reservation_date + 'T' + activeBooking.value.time_slot + '+08:00').getTime() > Date.now())

const activeTablesForDecision = computed(() => decisionTables.value)

// Omit historical checkouts abandoned before submission.
const submittedBookings = computed(() => reservations.value.filter(booking =>
  booking.payments?.length || !['expired', 'checkout_abandoned'].includes(booking.cancellation_reason)))

const filteredBookings = computed(() => statusFilter.value === 'all' ? submittedBookings.value
  : submittedBookings.value.filter(booking => booking.review_status === statusFilter.value))
const pendingCountLabel = computed(() => submittedBookings.value.filter(booking => booking.review_status === 'pending_verification').length)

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
  payoutReference.value = ''
  opener = document.activeElement
  showingFoodDetails.value = false
  foodPage.value = 0
  activeBooking.value = booking
  nextTick(() => closeButton.value?.focus())
  actionMode.value = null
  activePaymentIndex.value = 0
  rejectReason.value = ''
  voidReason.value = 'Voided by management.'
  requestResponseNote.value = ''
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
    const payments = activeBooking.value.payments || []
    activePaymentIndex.value = Math.max(0, payments.findIndex(p => p.status === 'pending_verification'))
    const req = pendingRequestFor(activeBooking.value)
    if (!(req && ['appeal', 'reschedule'].includes(req.request_type)) && !['confirmed', 'pending_verification'].includes(activeBooking.value.status)) return
    const response = await api.get('/admin/free-tables', { params: {
      reservation_id: booking.id, date: req?.requested_date || booking.reservation_date, slot: req?.requested_time_slot || booking.time_slot,
    } })
    if (version !== detailVersion) return
    decisionTables.value = response.data.data || []
    selectedTableId.value = decisionTables.value.find(t => t.id === activeBooking.value.dining_table_id)?.id || decisionTables.value[0]?.id || null
  } catch {
    if (version === detailVersion) modalError.value = detailsReady.value ? 'Available tables could not be loaded. Reopen this booking to retry.' : 'Unable to load booking details. Close and try again.'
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
  activePaymentIndex.value = 0
  modalError.value = ''
  fieldErrors.value = {}
}

const handleAccept = async () => {
  if (!activeBooking.value) return
  modalError.value = ''
  fieldErrors.value = {}
  if (!selectedTableId.value) {
    fieldErrors.value.dining_table_id = 'Please assign an available table first.'
    await scrollBookingModalError()
    return
  }

  actionFeedback.value = 'Confirming reservation…'
  isProcessing.value = true
  try {
    const bookingId = activeBooking.value.id
    const response = await api.post(`/admin/reservations/${bookingId}/approve`, {
      dining_table_id: selectedTableId.value,
    })
    const updated = response.data.data
    const idx = reservations.value.findIndex(r => r.id === bookingId)
    if (idx >= 0) reservations.value[idx] = updated


    activeBooking.value = updated
    actionMode.value = null
    syncAdminCache()
    bannerMessage.value = `Confirmed ${updated.reservation_code}.`
  } catch (err) {
    modalError.value = err?.response?.data?.message || 'Unable to confirm booking.'
    if (err?.response?.status === 409) {
      loadOverview(true).catch(() => {})
    }
    await scrollBookingModalError()
  } finally {
    actionFeedback.value = ''
    isProcessing.value = false
  }
}

const handleConfirmReject = async () => {
  if (!activeBooking.value) return
  modalError.value = ''
  fieldErrors.value = {}
  if (!rejectReason.value.trim()) {
    fieldErrors.value.reason = 'Please enter a rejection reason.'
    await scrollBookingModalError()
    return
  }

  actionFeedback.value = 'Rejecting booking…'
  isProcessing.value = true
  try {
    const bookingId = activeBooking.value.id
    const response = await api.post(`/admin/reservations/${bookingId}/reject`, {
      reason: rejectReason.value.trim(),
    })
    const updated = response.data.data
    const idx = reservations.value.findIndex(r => r.id === bookingId)
    if (idx >= 0) reservations.value[idx] = updated

    activeBooking.value = updated
    actionMode.value = null
    syncAdminCache()
    bannerMessage.value = `Rejected ${updated.reservation_code}.`
  } catch (err) {
    modalError.value = err?.response?.data?.message || 'Unable to reject booking.'
    await scrollBookingModalError()
  } finally {
    actionFeedback.value = ''
    isProcessing.value = false
  }
}

const handleConfirmVoid = async () => {
  if (!activeBooking.value) return
  modalError.value = ''
  fieldErrors.value = {}

  actionFeedback.value = 'Voiding reservation…'
  isProcessing.value = true
  try {
    const bookingId = activeBooking.value.id
    const response = await api.post(`/admin/reservations/${bookingId}/void`, {
      reason: voidReason.value.trim() || 'Voided by management.',
    })
    const updated = response.data.data
    const idx = reservations.value.findIndex(r => r.id === bookingId)
    if (idx >= 0) reservations.value[idx] = updated

    activeBooking.value = updated
    actionMode.value = null
    syncAdminCache()
    bannerMessage.value = `Voided ${updated.reservation_code}.`
  } catch (err) {
    modalError.value = err?.response?.data?.message || 'Unable to void reservation.'
    await scrollBookingModalError()
  } finally {
    actionFeedback.value = ''
    isProcessing.value = false
  }
}

const handleResolveRequest = async (decision) => {
  const booking = activeBooking.value
  const req = activePendingRequest.value
  if (!booking || !req) return

  modalError.value = ''
  fieldErrors.value = {}

  if (decision === 'decline' && !requestResponseNote.value.trim()) {
    fieldErrors.value.admin_response = 'Enter a brief note explaining why this request was declined.'
    await scrollBookingModalError()
    return
  }

  if (decision === 'approve' && (req.request_type === 'appeal' || req.request_type === 'reschedule') && !selectedTableId.value) {
    fieldErrors.value.dining_table_id = 'Please assign an available table first.'
    await scrollBookingModalError()
    return
  }

  actionFeedback.value = decision === 'approve' ? 'Confirming request…' : 'Rejecting request…'
  isProcessing.value = true
  try {
    const payload = {
      decision,
      admin_response: requestResponseNote.value.trim() || null,
    }
    if (decision === 'approve' && req.request_type === 'refund') {
      payload.payout_reference = payoutReference.value.trim()
      payload.payout_amount = refundTotal.value.toFixed(2)
    }
    if (decision === 'approve' && (req.request_type === 'appeal' || req.request_type === 'reschedule')) {
      payload.dining_table_id = selectedTableId.value
    }

    const response = await api.post(`/admin/reservation-requests/${req.id}/resolve`, payload)
    const updated = response.data.data
    const idx = reservations.value.findIndex(r => r.id === booking.id)
    if (idx >= 0) reservations.value[idx] = updated

    activeBooking.value = updated
    requestResponseNote.value = ''
    syncAdminCache()
    loadOverview(true).catch(() => {})
    bannerMessage.value = response.data.message || `Updated ${updated.reservation_code}.`
  } catch (err) {
    modalError.value = err?.response?.data?.message || 'Unable to resolve patron request.'
    if (err?.response?.status === 409) {
      loadOverview(true).catch(() => {})
    }
    await scrollBookingModalError()
  } finally {
    isProcessing.value = false
    actionFeedback.value = ''
  }
}

const formatRequestType = (type) => {
  if (type === 'cancel') return 'Cancellation'
  if (type === 'appeal') return 'Payment Appeal'
  if (type === 'reschedule') return 'Reschedule'
  if (type === 'refund') return 'Refund'
  return 'Request'
}



const statusClass = (status) => {
  if (status === 'confirmed') return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/35'
  if (status === 'cancelled') return 'bg-rose-500/10 text-rose-300 border-rose-500/40'
  return 'bg-brass-400/10 text-brass-300 border-brass-400/45'
}
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory flex flex-col">
    <AdminHeader :inert="Boolean(activeBooking)" />

    <main :inert="Boolean(activeBooking)" class="flex-1 max-w-[1440px] w-full mx-auto px-5 sm:px-10 lg:px-14 py-7 space-y-6">
      <!-- Top Header & Filter Strip -->
      <div class="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-ivory/10">
        <div>
          <p class="text-[10px] font-sans uppercase tracking-[0.28em] text-ivory/50">Operations Console</p>
          <h1 class="font-bacasime text-2xl sm:text-[1.75rem] tracking-[0.14em] text-ivory uppercase leading-none mt-1.5">
            Reservations
          </h1>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 font-sans text-[10px] uppercase tracking-[0.2em]">
          <button
            v-for="tab in [
              { id: 'all', label: 'All' },
              { id: 'pending_verification', label: `Awaiting Verification (${pendingCountLabel})` },
              { id: 'confirmed', label: 'Confirmed' },
            ]"
            :key="tab.id"
            @click="statusFilter = tab.id"
            class="px-3.5 py-2 border transition-colors inline-flex items-center gap-2"
            :class="statusFilter === tab.id
              ? 'bg-ivory/90 text-obsidian-950 border-ivory/90 font-semibold'
              : 'bg-obsidian-900 border-ivory/15 text-ivory/60 hover:text-ivory hover:border-ivory/35'"
          >
            {{ tab.label }}
          </button>
        </div>
      </div>

      <div v-if="loadError" class="p-3.5 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs">
        {{ loadError }}
      </div>
      <div v-if="bannerMessage" class="p-3.5 bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs flex items-center justify-between">
        <span>{{ bannerMessage }}</span>
        <button @click="bannerMessage = ''" class="text-emerald-300 hover:text-ivory"><X class="w-4 h-4" /></button>
      </div>



      <p v-if="isLoading" role="status" class="sr-only">Loading bookings</p>
      <div v-if="!isLoading && filteredBookings.length === 0" class="py-16 px-4 flex flex-col items-center justify-center gap-3 text-center text-xs text-ivory/55 bg-obsidian-900 border border-ivory/15">
        <CalendarX class="w-7 h-7 text-ivory/35" />
        <span class="font-sans uppercase tracking-[0.2em] text-[10px]">No bookings found</span>
      </div>

      <!-- Editorial Bookings Table -->
      <div v-else class="space-y-4">
        <div class="overflow-x-auto border border-ivory/15 bg-obsidian-900">
          <table class="booking-list w-full text-left text-xs">
            <thead class="bg-obsidian-950 border-b border-ivory/10 text-ivory/55 font-sans uppercase text-[10px] tracking-[0.22em]">
              <tr>
                <th class="px-4 py-3.5 font-medium">Guest</th>
                <th class="px-4 py-3.5 font-medium">Zone &amp; Schedule</th>
                <th class="px-4 py-3.5 font-medium">Booking activity</th>
                <th class="px-4 py-3.5 font-medium">Booking total</th>
                <th class="px-4 py-3.5 font-medium">Status</th>
                <th class="px-4 py-3.5 font-medium text-right">Details</th>
              </tr>
            </thead>
            <tbody :class="{ 'skeleton-layout': isLoading }" :inert="isLoading" class="divide-y divide-ivory/10 text-xs">
              <tr v-for="b in isLoading ? bookingRows : paginatedBookings" :key="b.id" class="hover:bg-ivory/[0.03] transition-colors">
                <td class="px-4 py-4">
                  <div class="font-alegreya text-[15px] text-ivory leading-snug"><span data-skeleton-text>{{ b.customer?.name || 'Guest' }}</span></div>
                  <div class="text-[11px] font-mono text-ivory/55 mt-0.5"><span data-skeleton-text>{{ b.guest_count }} Guests</span></div>
                </td>
                <td class="px-4 py-4">
                  <div class="text-ivory/90"><span data-skeleton-text>{{ b.dining_area }}</span></div>
                  <div class="text-[11px] font-mono text-ivory/55 mt-0.5"><span data-skeleton-text>{{ b.reservation_date }} • {{ b.time_slot }}</span></div>
                </td>
                <td data-label="Booking activity" class="px-4 py-4 text-[11px]">
                  <span data-skeleton-text>{{ activityLabel(b) }}</span>
                </td>
                <td data-label="Booking total" class="px-4 py-4 font-mono text-[11px]">
                  <div class="text-brass-300 font-semibold"><span data-skeleton-text>₱{{ Number(b.total_amount).toLocaleString() }}</span></div>
                  <div v-if="b.payments?.[0]" class="text-[10px] text-ivory/50 uppercase mt-0.5">
                    <span data-skeleton-text>{{ b.payments[0].payment_method }}</span>
                  </div>
                </td>
                <td class="px-4 py-4">
                  <span data-skeleton-box v-if="reviewLabel(b)" class="inline-block px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider border" :class="statusClass(b.review_status)">
                    {{ reviewLabel(b) }}
                  </span>
                  <p v-if="!reviewLabel(b)" class="text-xs text-ivory/70">{{ bookingDecision(b) }}</p>
                  <div v-if="b.status === 'confirmed'" class="text-[10px] font-mono text-ivory/65 mt-1.5">
                    Table {{ b.assigned_table }}
                  </div>
                </td>
                <td class="px-4 py-4 text-right">
                  <button data-skeleton-box
                    :disabled="loadingDetails && activeBooking?.id === b.id" @click="openBookingModal(b)"
                    class="px-3.5 py-1.5 border border-ivory/25 text-ivory/80 font-sans text-[10px] uppercase tracking-[0.2em] hover:border-ivory/70 hover:text-ivory inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-50"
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

    <!-- Booking detail -->
    <div
      v-if="activeBooking" role="dialog" aria-modal="true" aria-label="Booking review"
      class="fixed inset-0 z-50 flex items-center justify-center sm:p-4 bg-obsidian-950/85"
      @keydown.esc.stop="closeModal" @click.self="closeModal"
    >
      <div ref="bookingModalRef" class="w-full max-w-5xl bg-obsidian-900 border border-ivory/15 shadow-2xl overflow-hidden h-[100dvh] sm:h-auto sm:max-h-[92dvh] flex flex-col">
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-400/70 to-transparent flex-shrink-0"></div>

        <!-- Modal Header -->
        <div class="px-6 py-4 border-b border-ivory/10 flex items-center justify-between gap-3 flex-shrink-0">
          <div class="min-w-0 flex flex-wrap items-center gap-x-4 gap-y-2">
            <div>
              <h2 class="font-alegreya text-2xl leading-tight">{{ activeBooking.customer?.name || 'Guest' }}</h2>
              <p class="font-mono text-xs text-ivory/65">{{ activityLabel(activeBooking) }} · {{ activeBooking.reservation_code }}</p>
            </div>
            <span v-if="reviewLabel(activeBooking)" class="px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider border" :class="statusClass(activeBooking.review_status)">
              {{ reviewLabel(activeBooking) }}
            </span>
          </div>
          <button ref="closeButton" aria-label="Close" @click="closeModal" class="text-ivory/55 hover:text-ivory p-1 transition-colors"><X class="w-4 h-4" /></button>
        </div>

        <p v-if="loadingDetails" role="status" class="sr-only">Loading booking details</p>
        <p v-if="actionFeedback" role="status" class="sr-only">{{ actionFeedback }}</p>
        <p v-if="modalError" role="alert" :data-error="true" class="px-5 py-2 text-rose-300">{{ modalError }}</p>
        <div v-if="loadingDetails || detailsReady" :aria-busy="loadingDetails" class="detail-scroll min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <div :class="{ 'skeleton-layout': loadingDetails }" :inert="loadingDetails" class="booking-layout text-sm">
            <div class="booking-review-column">
            <section aria-label="Guest payment proof" class="booking-proof min-w-0 space-y-2">
              <h3 class="font-alegreya text-xl">Guest payment proof</h3>
              <!-- Multi-payment switcher (only when >1 payment) -->
              <div v-if="(activeBooking.payments?.length || 0) > 1" class="flex items-center justify-between gap-2 flex-shrink-0">
                <span class="text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/50">Payment Proof</span>
                <div class="flex flex-wrap items-center gap-1 font-mono text-xs">
                  <button
                    v-for="(p, idx) in activeBooking.payments"
                    :key="p.id"
                    type="button"
                    :disabled="isProcessing" :aria-pressed="activePaymentIndex === idx" @click="selectPayment(idx)"
                    class="px-2 py-0.5 border transition-colors"
                    :class="activePaymentIndex === idx
                      ? 'bg-ivory/90 text-obsidian-950 border-ivory/90 font-semibold'
                      : 'bg-obsidian-900 border-ivory/20 text-ivory/60 hover:text-ivory'"
                  >
                    #{{ idx + 1 }}
                  </button>
                </div>
              </div>

              <div data-skeleton-box class="proof-frame border border-ivory/15 bg-obsidian-950 overflow-hidden flex items-center justify-center relative">
                <template v-if="activePayment?.proof_url && !loadingDetails">
                  <iframe v-if="isPdfUrl(activePayment.proof_url)" :src="activePayment.proof_url" class="w-full h-full border-0" title="Payment proof PDF"></iframe>
                  <button v-else-if="!brokenProofs[activePayment.id]" type="button" @click="zoomedProofUrl = activePayment.proof_url"
                    class="group relative w-full h-full flex items-center justify-center hover:bg-obsidian-950/40 transition-colors">
                    <img :src="activePayment.proof_url" alt="Payment proof uploaded by the guest"
                      @error="brokenProofs[activePayment.id] = true" class="w-full h-full object-contain" />
                    <span class="absolute bottom-2.5 right-2.5 px-2.5 py-1 bg-obsidian-950/90 border border-ivory/25 text-[10px] font-sans uppercase tracking-[0.18em] text-ivory inline-flex items-center gap-1.5 opacity-90 group-hover:opacity-100 group-hover:border-ivory/60 transition-all">
                      <ZoomIn class="w-3 h-3" /><span>Expand</span>
                    </span>
                  </button>
                  <div v-else class="flex flex-col items-center justify-center gap-2 px-4 text-center">
                    <FileImage class="w-7 h-7 text-ivory/30" />
                    <span class="text-[11px] text-ivory/50 italic">Proof preview unavailable</span>
                  </div>
                </template>
                <div v-else class="flex flex-col items-center justify-center gap-2 px-4 text-center">
                  <FileImage class="w-7 h-7 text-ivory/30" />
                  <span class="text-[11px] text-ivory/50 italic">No payment proof attached</span>
                </div>
              </div>
              <div class="text-xs text-ivory/65">
                <p v-if="activePayment">Payment method · {{ activePayment.payment_method === 'gcash' ? 'GCash' : activePayment.payment_method }}</p>
                <div v-if="activePayment?.admin_notes" class="text-[10px] text-brass-300 break-words" :title="activePayment.admin_notes">
                  Note: {{ activePayment.admin_notes }}
                </div>
              </div>
            </section>
            <section aria-label="Booking actions" class="booking-actions min-w-0 space-y-4">
                <!-- Inline Reject Reason Confirmation -->
                <div v-if="actionMode === 'reject'" class="space-y-2.5">
                  <div :data-error="Boolean(fieldErrors.reason)">
                    <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-rose-300 mb-1.5">Rejection Reason</label>
                    <textarea
                      v-model="rejectReason"
                      rows="2"
                      @input="delete fieldErrors.reason"
                      class="w-full bg-obsidian-900 border px-3 py-2 text-base sm:text-xs text-ivory focus:outline-none transition-colors"
                      :class="fieldErrors.reason ? 'border-rose-500' : 'border-rose-500/40 focus:border-rose-400'"
                    ></textarea>
                    <p v-if="fieldErrors.reason" class="mt-1 text-[11px] text-rose-400">
                      {{ fieldErrors.reason }}
                    </p>
                  </div>

                  <div class="flex justify-end gap-2">
                    <button data-skeleton-box @click="actionMode = null; modalError = ''; fieldErrors = {}" :disabled="isProcessing" class="px-3 py-2 text-[10px] font-sans uppercase tracking-[0.2em] text-ivory/60 hover:text-ivory transition-colors">
                      Back
                    </button>
                    <button data-skeleton-box
                      @click="handleConfirmReject"
                      :disabled="isProcessing"
                      class="px-4 py-2 bg-rose-600 text-ivory font-sans text-[10px] font-semibold uppercase tracking-[0.2em] hover:bg-rose-500 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                      :aria-busy="actionFeedback === 'Rejecting booking…'"
                    >
                      <Loader2 v-if="actionFeedback === 'Rejecting booking…'" class="w-3.5 h-3.5 animate-spin" />
                      <span>{{ actionFeedback === 'Rejecting booking…' ? 'Rejecting...' : 'Reject' }}</span>
                    </button>
                  </div>
                </div>

                <!-- Inline Void Reservation Confirmation -->
                <div v-else-if="actionMode === 'void'" class="space-y-2.5">
                  <div>
                    <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-rose-300 mb-1.5">Void Reason</label>
                    <input
                      v-model="voidReason"
                      type="text"
                      placeholder="Reason for voiding this booking"
                      class="w-full bg-obsidian-900 border border-rose-500/40 px-3 py-2 text-base sm:text-xs text-ivory placeholder:text-ivory/35 focus:outline-none focus:border-rose-400 transition-colors"
                    />
                  </div>

                  <div class="flex justify-end gap-2">
                    <button data-skeleton-box @click="actionMode = null; modalError = ''" :disabled="isProcessing" class="px-3 py-2 text-[10px] font-sans uppercase tracking-[0.2em] text-ivory/60 hover:text-ivory transition-colors">
                      Back
                    </button>
                    <button data-skeleton-box
                      @click="handleConfirmVoid"
                      :disabled="isProcessing"
                      class="px-4 py-2 bg-rose-600 text-ivory font-sans text-[10px] font-semibold uppercase tracking-[0.2em] hover:bg-rose-500 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                      :aria-busy="actionFeedback === 'Voiding reservation…'"
                    >
                      <Loader2 v-if="actionFeedback === 'Voiding reservation…'" class="w-3.5 h-3.5 animate-spin" />
                      <span>{{ actionFeedback === 'Voiding reservation…' ? 'Voiding...' : 'Confirm Void' }}</span>
                    </button>
                  </div>
                </div>

                <!-- Default Pending Controls -->
                <template v-if="!actionMode && !activePendingRequest && activeBooking.status === 'pending_verification'">
                  <div class="border-t border-ivory/15 pt-4">
                    <h3 class="font-alegreya text-xl mb-2">Confirm reservation</h3>
                    <p class="text-sm text-ivory/75 mb-3">Check the payment proof, table and pre-order together. Confirming accepts the reservation and issues its receipt.</p>
                    <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/55 mb-1.5">
                      Assign Table
                    </label>
                    <LuxSelect data-skeleton-box
                      v-model="selectedTableId"
                      :options="activeTablesForDecision.map(t => ({
                        value: t.id,
                        label: `${t.table_number} (${t.min_capacity}-${t.max_capacity} guests)`
                      }))"
                      :disabled="isProcessing"
                      :error="Boolean(fieldErrors.dining_table_id)"
                      empty-text="No free tables for this slot"
                      mono
                      trigger-class="bg-obsidian-900 text-base sm:text-xs"
                      @change="delete fieldErrors.dining_table_id"
                    />
                    <p v-if="fieldErrors.dining_table_id" class="mt-1 text-[11px] text-rose-400">
                      {{ fieldErrors.dining_table_id }}
                    </p>
                  </div>


                  <div class="grid grid-cols-2 gap-2">
                    <button data-skeleton-box
                      @click="handleAccept"
                      :disabled="isProcessing || !selectedTableId"
                      class="py-2.5 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-300 hover:border-brass-300 active:scale-[0.98] inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-all"
                      :aria-busy="actionFeedback === 'Confirming reservation…'"
                    >
                      <Loader2 v-if="actionFeedback === 'Confirming reservation…'" class="w-3.5 h-3.5 animate-spin" />
                      <Check v-else class="w-3.5 h-3.5" />
                      <span>{{ actionFeedback === 'Confirming reservation…' ? 'Confirming...' : 'Confirm' }}</span>
                    </button>

                    <button data-skeleton-box
                      @click="actionMode = 'reject'; modalError = ''; fieldErrors = {}"
                      :disabled="isProcessing"
                      class="py-2.5 border border-rose-500/45 text-rose-300 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:bg-rose-500/10 hover:border-rose-400/70 inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                    >
                      <Ban class="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>

                </template>

                <section v-if="!actionMode && !activePendingRequest && upcomingConfirmed" class="border border-ivory/20 p-3 space-y-2">
                  <label class="block text-xs">Move to another table in the same dining area</label>
                  <LuxSelect data-skeleton-box v-model="selectedTableId" aria-label="Reassignment table" placeholder="Choose table" :options="activeTablesForDecision.map(t => ({ value: t.id, label: `${t.table_number} (${t.min_capacity}-${t.max_capacity} guests)` }))" />
                  <button data-skeleton-box type="button" :disabled="isProcessing || !selectedTableId || selectedTableId === activeBooking.dining_table_id" @click="reassignTable" class="border border-ivory/25 px-3 py-2 text-xs inline-flex items-center gap-1.5 disabled:opacity-50" :aria-busy="actionFeedback === 'Reassigning table…'">
                    <Loader2 v-if="actionFeedback === 'Reassigning table…'" class="w-3.5 h-3.5 animate-spin" />
                    <span>{{ actionFeedback === 'Reassigning table…' ? 'Reassigning table...' : 'Reassign table' }}</span>
                  </button>
                </section>
                <!-- Default Active / Confirmed Controls -->
                <template v-if="!actionMode && activeBooking.status === 'confirmed'">
                  <button data-skeleton-box
                    :disabled="loadingReceipt === activeBooking.reservation_code" :aria-busy="loadingReceipt === activeBooking.reservation_code" @click="emit('view-receipt', activeBooking)"
                    class="w-full py-2.5 border border-ivory/25 text-ivory/85 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:border-ivory/65 hover:text-ivory inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                  >
                    <Loader2 v-if="loadingReceipt === activeBooking.reservation_code" class="w-3.5 h-3.5 animate-spin" />
                    <Receipt v-else class="w-3.5 h-3.5" />
                    <span>{{ loadingReceipt === activeBooking.reservation_code ? 'Loading receipt...' : (activeBooking.payments?.some(p => p.receipt_number) ? 'View restaurant receipt' : 'View booking summary') }}</span>
                  </button>

                  <button data-skeleton-box
                    type="button"
                    v-if="!activePendingRequest && upcomingConfirmed"
                    @click="actionMode = 'void'; modalError = ''; fieldErrors = {}"
                    :disabled="isProcessing"
                    class="w-full py-2.5 border border-rose-500/45 text-rose-300 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:bg-rose-500/10 hover:border-rose-400/70 inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                  >
                    <RotateCcw class="w-3.5 h-3.5" />
                    <span>Void Reservation</span>
                  </button>
                </template>

                <!-- Already Voided / Cancelled State -->
                <template v-if="!actionMode && (activeBooking.status === 'cancelled' || activePendingRequest)">
                  <!-- Active Patron Resolution Request (Appeal / Reschedule / Refund) -->
                  <div v-if="activePendingRequest" class="space-y-2.5 ">
                    <div class="flex items-center justify-between gap-2">
                      <span class="inline-flex items-center gap-1.5 text-[10px] font-sans uppercase tracking-[0.2em] text-brass-300 font-semibold">
                        <Scale class="w-3.5 h-3.5" />
                        <span>{{ formatRequestType(activePendingRequest.request_type) }} Request</span>
                      </span>
                      <button data-skeleton-box
                        v-if="activePendingRequest.proof_url"
                        type="button"
                        @click="zoomedProofUrl = activePendingRequest.proof_url"
                        class="text-[10px] font-mono text-brass-300 underline hover:text-brass-200"
                      >
                        View Proof
                      </button>
                    </div>

                    <div class="p-2.5 bg-obsidian-900 border border-ivory/10 space-y-1 text-[11px] font-mono">
                      <div v-if="activePendingRequest.request_type === 'reschedule'" class="text-brass-300">
                        New Slot: {{ activePendingRequest.requested_date }} @ {{ activePendingRequest.requested_time_slot }}
                      </div>
                      <div v-if="activePendingRequest.request_type === 'refund'" class="text-brass-300">
                        {{ (activePendingRequest.refund_channel || '').toUpperCase() }} • {{ activePendingRequest.refund_account_name }} ({{ activePendingRequest.refund_account_number }})
                      </div>
                      <p class="text-ivory/80 font-sans leading-snug break-words">
                        "{{ activePendingRequest.reason }}"
                      </p>
                    </div>

                    <div v-if="activePendingRequest.request_type === 'appeal' || activePendingRequest.request_type === 'reschedule'">
                      <label class="block text-[10px] font-sans uppercase tracking-[0.2em] text-ivory/55 mb-1">
                        Assign Table
                      </label>
                      <LuxSelect data-skeleton-box
                        v-model="selectedTableId"
                        :options="activeTablesForDecision.map(t => ({
                          value: t.id,
                          label: `${t.table_number} (${t.min_capacity}-${t.max_capacity} guests)`
                        }))"
                        :disabled="isProcessing"
                        :error="Boolean(fieldErrors.dining_table_id)"
                        empty-text="No free tables for target slot"
                        mono
                        trigger-class="bg-obsidian-900 text-base sm:text-xs"
                        @change="delete fieldErrors.dining_table_id"
                      />
                      <p v-if="fieldErrors.dining_table_id" class="mt-1 text-[11px] text-rose-400">
                        {{ fieldErrors.dining_table_id }}
                      </p>
                    </div>

                    <label v-if="activePendingRequest.request_type === 'refund'" class="block text-sm">
                      <span class="block mb-2">Refund amount · ₱{{ refundTotal.toLocaleString() }}</span>
                      GCash payout reference
                      <input v-model="payoutReference" maxlength="80" class="block w-full mt-1 p-2 bg-obsidian-900 border border-ivory/20" />
                      <span class="text-xs">Confirm only after sending the full refund to the account above.</span>
                    </label>
                    <div :data-error="Boolean(fieldErrors.admin_response)">
                      <input
                        v-model="requestResponseNote"
                        type="text"
                        @input="delete fieldErrors.admin_response"
                        placeholder="Decision note (required when rejecting)"
                        class="w-full bg-obsidian-900 border px-2.5 py-1.5 text-base sm:text-xs text-ivory placeholder:text-ivory/35 focus:outline-none transition-colors"
                        :class="fieldErrors.admin_response ? 'border-rose-500' : 'border-ivory/20 focus:border-ivory/65'"
                      />
                      <p v-if="fieldErrors.admin_response" class="mt-1 text-[11px] text-rose-400">
                        {{ fieldErrors.admin_response }}
                      </p>
                    </div>


                    <div class="grid grid-cols-2 gap-2">
                      <button data-skeleton-box
                        type="button"
                        v-if="['reschedule', 'refund'].includes(activePendingRequest.request_type)"
                        @click="handleResolveRequest('approve')"
                        :disabled="isProcessing || (activePendingRequest.request_type === 'refund' && !payoutReference.trim())"
                        class="py-2 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] hover:bg-brass-300 hover:border-brass-300 inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-all"
                        :aria-busy="actionFeedback === 'Confirming request…'"
                      >
                        <Loader2 v-if="actionFeedback === 'Confirming request…'" class="w-3.5 h-3.5 animate-spin" />
                        <Check v-else class="w-3.5 h-3.5" />
                        <span>{{ actionFeedback === 'Confirming request…' ? (activePendingRequest.request_type === 'refund' ? 'Processing refund...' : 'Confirming...') : 'Confirm' }}</span>
                      </button>

                      <button data-skeleton-box
                        type="button"
                        v-if="activePendingRequest.status === 'pending'" @click="handleResolveRequest('decline')"
                        :disabled="isProcessing"
                        class="py-2 border border-rose-500/45 text-rose-300 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] hover:bg-rose-500/10 hover:border-rose-400/70 inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                        :aria-busy="actionFeedback === 'Rejecting request…'"
                      >
                        <Loader2 v-if="actionFeedback === 'Rejecting request…'" class="w-3.5 h-3.5 animate-spin" />
                        <Ban v-else class="w-3.5 h-3.5" />
                        <span>{{ actionFeedback === 'Rejecting request…' ? 'Rejecting...' : 'Reject' }}</span>
                      </button>
                    </div>
                  </div>

                  <template v-else>
                    <div v-if="bookingDecision(activeBooking)" class="text-sm text-ivory/75">
                      {{ bookingDecision(activeBooking) }}
                    </div>
                    <button data-skeleton-box
                      v-if="activeBooking.payments?.some(p => p.receipt_number)"
                      :disabled="loadingReceipt === activeBooking.reservation_code" :aria-busy="loadingReceipt === activeBooking.reservation_code" @click="emit('view-receipt', activeBooking)"
                      class="w-full py-2.5 border border-ivory/25 text-ivory/85 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:border-ivory/65 hover:text-ivory inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                    >
                      <Loader2 v-if="loadingReceipt === activeBooking.reservation_code" class="w-3.5 h-3.5 animate-spin" />
                      <Receipt v-else class="w-3.5 h-3.5" />
                      <span>{{ loadingReceipt === activeBooking.reservation_code ? 'Loading receipt...' : 'View restaurant receipt' }}</span>
                    </button>
                  </template>
                </template>
            </section>
              <section v-if="activeBooking.requests?.length" class="booking-history space-y-3">
                <h3 class="font-alegreya text-xl">Request history</h3>
                <div v-for="request in activeBooking.requests" :key="request.id" class="border-t border-ivory/15 pt-2">
                  <p>{{ formatRequestType(request.request_type) }} · {{ request.id === activePendingRequest?.id ? 'Awaiting Verification' : request.status === 'approved' ? 'Confirmed' : 'Rejected' }}</p>
                  <p class="text-xs text-ivory/70">{{ request.reason }}</p>
                  <p v-if="request.admin_response" class="mt-1 text-xs">{{ request.admin_response }}</p>
                </div>
              </section>
            </div>
            <div class="booking-context min-w-0 space-y-4">
              <div class="border-b border-ivory/15 pb-4 space-y-1">
                <div class="text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/50">Guest</div>
                <div class="font-alegreya text-base text-ivory break-words pt-0.5">{{ activeBooking.customer?.name || 'Guest' }}</div>
                <div class="font-mono text-[11px] text-ivory/60">
                  {{ activeBooking.guest_count }} Guests • {{ activeBooking.customer?.phone || 'No phone' }}
                </div>
                <div class="font-mono text-[11px] text-ivory/55 break-words">{{ activeBooking.customer?.email }}</div>
              </div>
              <div class="border-b border-ivory/15 pb-4 space-y-1">
                <div class="text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/50">Zone &amp; Schedule</div>
                <div class="font-alegreya text-[15px] text-ivory break-words pt-0.5">{{ activeBooking.dining_area }}</div>
                <div class="font-mono text-[11px] text-ivory/60">{{ activeBooking.reservation_date }} @ {{ activeBooking.time_slot }}</div>
                <div class="font-mono text-[11px] text-brass-300 pt-0.5">
                  Table: <span class="font-semibold">{{ activeBooking.assigned_table }}</span>
                </div>
                <div v-if="activeBooking.special_requests" class="text-[11px] text-brass-300/90 pt-1 leading-relaxed break-words whitespace-pre-wrap">
                  Note: {{ activeBooking.special_requests }}
                </div>
              </div>
              <section class="border-b border-ivory/15 py-3 space-y-2">
                <div class="flex items-center justify-between gap-2 flex-shrink-0">
                  <h3 class="font-alegreya text-xl">Pre-ordered food</h3>
                  <span v-if="activeBooking.preordered_items?.length" class="text-[10px] font-mono text-ivory/50">
                    {{ activeBooking.preordered_items.length }} {{ activeBooking.preordered_items.length === 1 ? 'item' : 'items' }}
                  </span>
                </div>
                <div v-if="activeBooking.preordered_items?.length" id="booking-food-list" class="space-y-2.5">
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
                <div v-else class="flex items-center gap-2 text-center">
                  <UtensilsCrossed class="w-6 h-6 text-ivory/30" />
                  <span class="text-[11px] text-ivory/50 italic">Table reservation only</span>
                </div>
                <div v-if="foods.length > FOOD_PREVIEW_SIZE" class="flex flex-wrap items-center justify-between gap-2">
                  <button type="button" class="food-control text-brass-300" aria-controls="booking-food-list"
                    :aria-expanded="showingFoodDetails" @click="toggleFoodDetails">
                    {{ showingFoodDetails ? 'Show less' : `View all ${foods.length} items` }}
                  </button>
                  <nav v-if="showingFoodDetails && foodPages > 1" aria-label="Pre-order pages" class="flex items-center gap-2">
                    <button class="food-control" type="button" :disabled="foodPage === 0" @click="foodPage--">Previous</button>
                    <span aria-live="polite" class="font-mono text-xs">{{ foodPage + 1 }} / {{ foodPages }}</span>
                    <button class="food-control" type="button" :disabled="foodPage + 1 >= foodPages" @click="foodPage++">Next</button>
                  </nav>
                </div>
              </section>
              <section aria-label="Payment summary" class="booking-summary p-4 bg-obsidian-950 border border-ivory/15 flex flex-col gap-3">
                <div class="text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/50">Payment Summary</div>
                <div class="space-y-1.5 font-mono text-[11px]">
                  <div class="flex justify-between text-ivory/60"><span>Table Charge</span><span>₱{{ Number(activeBooking.table_deposit_amount || 0).toLocaleString() }}</span></div>
                  <div class="flex justify-between text-ivory/60"><span>Pre-Order Total</span><span>₱{{ Number(activeBooking.meal_deposit_amount || 0).toLocaleString() }}</span></div>
                  <div class="flex justify-between text-brass-300 font-semibold text-xs pt-2.5 border-t border-ivory/10"><span>Booking total</span><span>₱{{ Number(activeBooking.total_amount).toLocaleString() }}</span></div>
                  <div v-if="Number(activeBooking.payment_summary?.refunded)" class="flex justify-between text-ivory/75"><span>Returned</span><span>₱{{ Number(activeBooking.payment_summary.refunded).toLocaleString() }}</span></div>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>


    <!-- In-Page Proof Lightbox -->
    <div
      v-if="zoomedProofUrl" role="dialog" aria-modal="true" aria-label="Expanded proof"
      @keydown.esc.stop="zoomedProofUrl = null"
      class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-obsidian-950/90"
      @click="zoomedProofUrl = null"
    >
      <div class="relative w-fit max-w-[92vw] max-h-[90vh] bg-obsidian-900 border border-ivory/20 p-2.5 flex flex-col items-end" @click.stop>
        <button
          type="button"
          @click="zoomedProofUrl = null"
          class="mb-2 p-1 text-ivory/60 hover:text-ivory transition-colors"
          aria-label="Close"
        >
          <X class="w-4 h-4" />
        </button>
        <iframe v-if="isPdfUrl(zoomedProofUrl)" :src="zoomedProofUrl" title="Expanded payment proof PDF" class="w-[85vw] h-[78dvh]"></iframe>
        <img v-else :src="zoomedProofUrl" alt="Payment proof enlarged" class="block max-h-[82vh] w-auto max-w-full object-contain" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.booking-layout {
  display: grid;
  gap: 1.25rem;
  align-items: start;
  grid-template-areas: "proof" "context" "actions" "history";
}
.booking-review-column { display: contents; }
.booking-history { grid-area: history; }
.booking-proof { grid-area: proof; }
.booking-context { grid-area: context; }
.booking-actions { grid-area: actions; }
.proof-frame {
  aspect-ratio: 9 / 16;
  width: min(100%, 15rem, 35dvh);
}
.food-control {
  min-height: 2.75rem;
  padding-inline: .5rem;
  font-size: .8125rem;
  border-radius: .375rem;
}
.food-control:disabled { opacity: .35; }
.food-control:active:not(:disabled) { background: rgb(197 160 89 / 12%); }
@media (prefers-reduced-motion: no-preference) {
  .food-control { transition: transform var(--duration-fast) var(--ease-out-tight); }
  .food-control:active:not(:disabled) { transform: scale(.97); }
}
@media (min-width: 768px) {
  .booking-layout {
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    grid-template-areas: "review context";
    gap: 1.25rem 2rem;
  }
  .booking-review-column { grid-area: review; display: flex; flex-direction: column; gap: 1.25rem; min-width: 0; }
}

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
@media (max-width: 700px) {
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
    gap: .8rem;
    padding: 1rem;
  }
  .booking-list td { padding: 0; overflow-wrap: anywhere; }
  .booking-list td[data-label]::before {
    display: block;
    content: attr(data-label);
    margin-bottom: .2rem;
    font: .7rem sans-serif;
    color: #b4afa4;
  }
  .booking-list td:last-child button { min-height: 2.5rem; }
}
</style>
