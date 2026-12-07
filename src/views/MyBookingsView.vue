<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { CalendarX, Receipt, UtensilsCrossed, AlertCircle, Scale, X, Loader2, Upload, CheckCircle2 } from 'lucide-vue-next'
import api from '../composables/useApi'
import { restaurantDate } from '../utils/restaurantDate'
import { useAuth } from '../composables/useAuth'
import { prepareImageForUpload } from '../utils/imageUpload'
import { scrollToFirstError } from '../utils/formScroll'
import PaymentUploadModal from '../components/reservation/PaymentUploadModal.vue'
import LuxSelect from '../components/ui/LuxSelect.vue'

const emit = defineEmits(['open-auth', 'open-reserve', 'view-receipt'])

const router = useRouter()
const { user, isAuthenticated } = useAuth()

const bookings = ref([])
const paymentBooking = ref(null)
const isLoading = ref(false)
const errorMessage = ref('')
const bannerMessage = ref('')
const statusFilter = ref('all')
const currentPage = ref(1)
const PAGE_SIZE = 5
const serverPages = ref(1)
let bookingRequestVersion = 0

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'pending_payment', label: 'Awaiting Payment' },
  { id: 'pending_verification', label: 'Pending' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
]

const REFUND_CHANNELS = [
  { value: 'gcash', label: 'GCash' },
]

// Local calendar dates (UTC+8 safe)
const todayStr = restaurantDate()
const tomorrowStr = restaurantDate(1)
const maxDateStr = restaurantDate(60)

// Resolution Request Modal state
const requestModalBooking = ref(null)
const requestModalRef = ref(null)
const requestType = ref('reschedule') // 'appeal' | 'reschedule' | 'refund'
const requestForm = ref({
  reason: '',
  payment_reference_no: '',
  proofFile: null,
  proofName: '',
  requested_date: tomorrowStr,
  requested_time_slot: '',
  refund_channel: 'gcash',
  refund_account_name: '',
  refund_account_number: '',
})
const rescheduleSlots = ref([])
const isLoadingSlots = ref(false)
const slotLoadError = ref('')
const isPreparingProof = ref(false)
const isSubmittingRequest = ref(false)
const requestFieldErrors = ref({})
const requestModalError = ref('')

// Track which booking IDs the patron has already viewed under each status tab
const seenByStatus = ref({})

const seenStorageKey = computed(() => {
  const uid = user.value?.id || 'guest'
  return `roderick_my_bookings_seen_v1_${uid}`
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

const formatBadgeCount = (count) => {
  return count > 99 ? '99+' : String(count)
}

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

const handleWindowFocus = () => {
  if (isAuthenticated.value) {
    loadMyBookings(true)
  }
}

onMounted(() => {
  loadSeenState()
  loadMyBookings(false)
  window.addEventListener('focus', handleWindowFocus)
})

onUnmounted(() => {
  window.removeEventListener('focus', handleWindowFocus)
})

watch(seenStorageKey, () => {
  loadSeenState()
})

watch(isAuthenticated, (authed) => {
  if (authed) {
    loadSeenState()
    loadMyBookings(false)
  } else {
    bookings.value = []
  }
})

const filteredBookings = computed(() => bookings.value)
const totalPages = computed(() => serverPages.value)
const paginatedBookings = computed(() => bookings.value)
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

const isOriginalSlotPast = (booking) => {
  if (!booking?.reservation_date) return false
  const timePart = booking.time_slot || '00:00:00'
  const slotDate = new Date(`${booking.reservation_date}T${timePart}+08:00`)
  if (Number.isNaN(slotDate.getTime())) {
    return String(booking.reservation_date) < todayStr
  }
  return slotDate.getTime() <= Date.now()
}

const isAutoCancelled = (booking) => {
  return booking?.cancellation_reason === 'expired' || Boolean((booking?.payments || []).some(p => /^auto-cancelled/i.test(String(p?.admin_notes || '').trim())))
}

const isVoided = (booking) => {
  return booking?.cancellation_reason === 'voided' || Boolean((booking?.payments || []).some(p => /^voided:/i.test(String(p?.admin_notes || '').trim())))
}

const isRefunded = (booking) => {
  return Boolean((booking?.payments || []).some(p => p.status === 'refunded'))
}

const isDisputeWindowExpired = (booking) => {
  const rejectedDates = (booking?.payments || [])
    .filter(p => p.status === 'rejected' && p.verified_at)
    .map(p => new Date(p.verified_at).getTime())
    .filter(ts => !Number.isNaN(ts))

  const refTs = rejectedDates.length > 0
    ? Math.max(...rejectedDates)
    : booking?.created_at
      ? new Date(booking.created_at).getTime()
      : null

  if (!refTs || Number.isNaN(refTs)) return false
  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000
  return Date.now() - refTs > SEVEN_DAYS_MS
}

const latestRequest = (booking) => {
  const list = booking?.requests || []
  return list[0] || null
}

const pendingRequest = (booking) => {
  return (booking?.requests || []).find(r => r.status === 'pending') || null
}

const canRequestResolution = (booking) => {
  if (!booking) return false
  if (['confirmed','pending_verification'].includes(booking.status)) return !pendingRequest(booking) && !isOriginalSlotPast(booking)
  if (booking.status !== 'cancelled') return false
  if ((booking.payments || []).some(p => p.status === 'verified')) return !pendingRequest(booking)
  if (isRefunded(booking) || isAutoCancelled(booking) || isVoided(booking)) return false
  if (pendingRequest(booking)) return false
  if (isDisputeWindowExpired(booking)) return false
  return true
}

const loadRescheduleSlots = async () => {
  const booking = requestModalBooking.value
  if (!booking || !requestForm.value.requested_date) {
    rescheduleSlots.value = []
    requestForm.value.requested_time_slot = ''
    return
  }

  isLoadingSlots.value = true
  slotLoadError.value = ''
  try {
    const response = await api.get('/reservations/availability', {
      params: {
        date: requestForm.value.requested_date,
        dining_area_id: booking.dining_area_id,
        guest_count: booking.guest_count,
      },
    })
    rescheduleSlots.value = response.data.data?.slots || []
    if (!rescheduleSlots.value.some(s => s.time_slot === requestForm.value.requested_time_slot && s.is_available)) {
      requestForm.value.requested_time_slot = ''
    }
  } catch (err) {
    rescheduleSlots.value = []
    requestForm.value.requested_time_slot = ''
    slotLoadError.value = err?.response?.data?.message || 'Unable to check open slots for this date.'
  } finally {
    isLoadingSlots.value = false
  }
}

watch(
  () => [requestModalBooking.value?.id, requestType.value, requestForm.value.requested_date],
  ([bookingId, type]) => {
    if (bookingId && type === 'reschedule') {
      loadRescheduleSlots()
    }
  }
)

const openRequestModal = (booking) => {
  requestModalBooking.value = booking
  requestType.value = booking.status !== 'cancelled' ? 'reschedule' : (isAutoCancelled(booking) || isVoided(booking)) ? 'refund' : isOriginalSlotPast(booking) ? 'reschedule' : 'appeal'
  requestFieldErrors.value = {}
  requestModalError.value = ''
  slotLoadError.value = ''
  rescheduleSlots.value = []
  requestForm.value = {
    reason: '',
    payment_reference_no: booking.payments?.[0]?.payment_reference_no || '',
    proofFile: null,
    proofName: '',
    requested_date: tomorrowStr,
    requested_time_slot: '',
    refund_channel: 'gcash',
    refund_account_name: booking.customer?.name || user.value?.name || '',
    refund_account_number: booking.customer?.phone || '',
  }
}

const closeRequestModal = () => {
  if (isSubmittingRequest.value || isPreparingProof.value) return
  requestModalBooking.value = null
  requestFieldErrors.value = {}
  requestModalError.value = ''
}

const clearReqError = (field) => {
  if (requestFieldErrors.value[field]) {
    delete requestFieldErrors.value[field]
  }
}

const handleAppealProofPick = async (event) => {
  const raw = event.target.files?.[0]
  clearReqError('proof_file')
  if (!raw) {
    requestForm.value.proofFile = null
    requestForm.value.proofName = ''
    return
  }

  isPreparingProof.value = true
  try {
    const prepared = await prepareImageForUpload(raw, {
      maxDimension: 1600,
      quality: 0.84,
      maxBytes: 2 * 1024 * 1024,
    })
    requestForm.value.proofFile = prepared
    requestForm.value.proofName = prepared.name
  } catch (err) {
    event.target.value = ''
    requestForm.value.proofFile = null
    requestForm.value.proofName = ''
    requestFieldErrors.value.proof_file = err.message || 'Unable to process this file.'
  } finally {
    isPreparingProof.value = false
  }
}

const handleSubmitRequest = async () => {
  const booking = requestModalBooking.value
  if (!booking) return

  requestFieldErrors.value = {}
  requestModalError.value = ''

  if (!requestForm.value.reason.trim() || requestForm.value.reason.trim().length < 5) {
    requestFieldErrors.value.reason = 'Please provide a brief explanation (at least 5 characters).'
  }

  if (requestType.value === 'reschedule') {
    if (!requestForm.value.requested_date || requestForm.value.requested_date < tomorrowStr) {
      requestFieldErrors.value.requested_date = 'Rescheduling is only available starting tomorrow and onward.'
    }
    if (!requestForm.value.requested_time_slot) {
      requestFieldErrors.value.requested_time_slot = 'Please select an available time slot.'
    }
  }

  if (requestType.value === 'refund') {
    if (!requestForm.value.refund_account_name.trim()) {
      requestFieldErrors.value.refund_account_name = 'Account holder name is required.'
    }
    if (!requestForm.value.refund_account_number.trim()) {
      requestFieldErrors.value.refund_account_number = 'Account or mobile number is required.'
    }
  }

  if (Object.keys(requestFieldErrors.value).length > 0) {
    await nextTick()
    scrollToFirstError(requestModalRef.value)
    return
  }

  isSubmittingRequest.value = true
  try {
    const fd = new FormData()
    fd.append('request_type', requestType.value)
    fd.append('reason', requestForm.value.reason.trim())

    if (requestForm.value.payment_reference_no.trim()) {
      fd.append('payment_reference_no', requestForm.value.payment_reference_no.trim())
    }
    if (requestForm.value.proofFile) {
      fd.append('proof_file', requestForm.value.proofFile)
    }

    if (requestType.value === 'reschedule') {
      fd.append('requested_date', requestForm.value.requested_date)
      fd.append('requested_time_slot', requestForm.value.requested_time_slot)
    }

    if (requestType.value === 'refund') {
      fd.append('refund_channel', requestForm.value.refund_channel)
      fd.append('refund_account_name', requestForm.value.refund_account_name.trim())
      fd.append('refund_account_number', requestForm.value.refund_account_number.trim())
    }

    const response = await api.post(`/reservations/${booking.reservation_code}/requests`, fd)
    const updated = response.data.data
    const idx = bookings.value.findIndex(b => b.id === booking.id)
    if (idx >= 0 && updated) {
      bookings.value[idx] = updated
    }

    bannerMessage.value = response.data.message || 'Your request has been submitted for management review.'
    requestModalBooking.value = null
  } catch (err) {
    const errors = err?.response?.data?.errors
    if (errors) {
      for (const [key, messages] of Object.entries(errors)) {
        if (messages?.[0]) requestFieldErrors.value[key] = messages[0]
      }
    }
    if (Object.keys(requestFieldErrors.value).length === 0) {
      requestModalError.value = err?.response?.data?.message || 'Unable to submit request right now.'
    }
    await nextTick()
    scrollToFirstError(requestModalRef.value)
  } finally {
    isSubmittingRequest.value = false
  }
}

const formatStatusLabel = (status) => {
  if (status === 'pending_verification') return 'Pending Verification'
  if (status === 'pending_payment') return 'Pending Payment'
  if (status === 'confirmed') return 'Confirmed'
  if (status === 'seated') return 'Seated'
  if (status === 'completed') return 'Completed'
  if (status === 'cancelled') return 'Cancelled'
  return status || 'Unknown'
}

const statusClass = (status) => {
  if (status === 'confirmed' || status === 'seated') return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/35'
  if (status === 'completed') return 'bg-ivory/10 text-ivory/80 border-ivory/25'
  if (status === 'cancelled') return 'bg-rose-500/10 text-rose-300 border-rose-500/40'
  return 'bg-brass-400/10 text-brass-300 border-brass-400/45'
}

const formatRequestTypeLabel = (type) => {
  if (type === 'cancel') return 'Cancellation Request'
  if (type === 'appeal') return 'Payment Appeal'
  if (type === 'reschedule') return 'Reschedule Request'
  if (type === 'refund') return 'Refund Request'
  return 'Request'
}

const formatPreorders = (booking) => {
  const items = booking.preordered_items || []
  if (!items.length) return ''
  return items.map(i => `${i.quantity}x ${i.item_name}`).join(', ')
}

const latestPaymentNote = (booking) => {
  const list = booking.payments || []
  for (const p of list) {
    if (p?.admin_notes) return p.admin_notes
  }
  return ''
}
</script>

<template>
  <div class="min-h-[82vh] bg-obsidian-950 text-ivory">
    <section class="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-14 pt-10 sm:pt-12 pb-20 space-y-8">
      <!-- Editorial Header + Minimal Underline Filter Bar -->
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-5 border-b border-ivory/10">
        <h1 class="font-bacasime text-3xl sm:text-4xl tracking-[0.06em] uppercase text-white leading-none">
          My Bookings
        </h1>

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
            Access your table reservations, verification status, pre-ordered cuts, and official digital receipts.
          </p>
          <div class="pt-3 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              @click="emit('open-auth')"
              class="px-7 py-3 bg-ivory/95 text-obsidian-950 border border-ivory/95 font-sans text-[11px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-300 hover:border-brass-300 active:scale-[0.98] transition-all"
            >
              Sign In / Register
            </button>
            <button
              type="button"
              @click="router.push('/menu')"
              class="px-6 py-3 border border-ivory/25 text-ivory/80 font-sans text-[11px] uppercase tracking-[0.2em] hover:border-ivory/65 hover:text-ivory transition-colors"
            >
              Browse Menu
            </button>
          </div>
        </div>
      </div>

      <!-- Authenticated Reservations Ledger -->
      <template v-else>
        <div v-if="errorMessage" class="p-4 bg-rose-950/50 border border-rose-500/40 text-rose-200 font-alegreya text-sm">
          {{ errorMessage }}
        </div>
        <div v-if="bannerMessage" class="p-4 bg-emerald-950/50 border border-emerald-500/40 text-emerald-200 font-alegreya text-sm flex items-center justify-between gap-3">
          <span>{{ bannerMessage }}</span>
          <button type="button" @click="bannerMessage = ''" class="text-emerald-300 hover:text-ivory"><X class="w-4 h-4" /></button>
        </div>

        <!-- Loading Skeleton -->
        <div v-if="isLoading" class="space-y-4 animate-pulse">
          <div v-for="n in 3" :key="n" class="p-6 sm:p-7 bg-obsidian-900/50 border border-ivory/10 rounded-sm space-y-3">
            <div class="h-4 bg-obsidian-800 rounded-sm w-1/4"></div>
            <div class="h-6 bg-obsidian-800 rounded-sm w-1/2"></div>
            <div class="h-3 bg-obsidian-800 rounded-sm w-1/3"></div>
          </div>
        </div>

        <!-- Empty State -->
        <div
          v-else-if="filteredBookings.length === 0"
          class="py-20 sm:py-24 px-6 bg-obsidian-900/40 border border-ivory/10 rounded-sm flex flex-col items-center justify-center text-center"
        >
          <div class="w-12 h-12 rounded-full border border-ivory/15 bg-obsidian-950/70 flex items-center justify-center text-brass-300/80 mb-5">
            <CalendarX class="w-5 h-5" />
          </div>
          <h2 class="font-bacasime text-2xl sm:text-3xl text-white tracking-[0.04em]">
            {{ bookings.length === 0 ? 'No Reservations Yet' : 'No Matching Bookings' }}
          </h2>
          <p class="mt-2 font-alegreya text-base text-ivory/60 max-w-md leading-relaxed">
            {{ bookings.length === 0
              ? 'Reserve a table ahead of your evening to secure your preferred dining room and dry-aged cuts.'
              : 'There are currently no reservations listed under this status.' }}
          </p>
          <button
            v-if="bookings.length === 0"
            type="button"
            @click="emit('open-reserve')"
            class="mt-7 px-7 py-3 bg-ivory/95 text-obsidian-950 border border-ivory/95 font-sans text-[11px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-300 hover:border-brass-300 active:scale-[0.98] transition-all"
          >
            Make Your First Reservation
          </button>
        </div>

        <!-- Booking Cards + Pagination (5 per page) -->
        <div v-else class="space-y-6">
          <div class="space-y-4">
            <article
              v-for="b in paginatedBookings"
              :key="b.id"
              class="bg-obsidian-900/55 border border-ivory/10 hover:border-ivory/25 rounded-sm transition-colors p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6"
            >
              <div class="space-y-2.5 min-w-0">
                <div class="flex flex-wrap items-center gap-2.5">
                  <span class="font-mono text-sm font-semibold tracking-wider text-white">
                    {{ b.reservation_code }}
                  </span>
                  <span
                    class="px-2.5 py-0.5 rounded-sm text-[10px] font-sans uppercase tracking-[0.16em] border"
                    :class="statusClass(b.status)"
                  >
                    {{ formatStatusLabel(b.status) }}
                  </span>
                  <span
                    v-if="isRefunded(b)"
                    class="px-2.5 py-0.5 rounded-sm text-[10px] font-sans uppercase tracking-[0.16em] border border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                  >
                    Refunded
                  </span>
                  <span
                    v-else-if="isAutoCancelled(b)"
                    class="px-2.5 py-0.5 rounded-sm text-[10px] font-sans uppercase tracking-[0.16em] border border-ivory/15 bg-obsidian-950 text-ivory/55"
                  >
                    Forfeited · Expired
                  </span>
                  <span
                    v-else-if="pendingRequest(b)"
                    class="px-2.5 py-0.5 rounded-sm text-[10px] font-sans uppercase tracking-[0.16em] border border-brass-400/40 bg-brass-400/10 text-brass-300"
                  >
                    {{ formatRequestTypeLabel(pendingRequest(b).request_type) }} Pending
                  </span>
                </div>

                <div class="font-bacasime text-xl sm:text-2xl text-ivory tracking-[0.02em] leading-snug">
                  {{ b.dining_area }}
                </div>

                <div class="flex flex-wrap items-center gap-x-3 gap-y-1 font-alegreya text-sm sm:text-[15px] text-ivory/70">
                  <span>{{ b.reservation_date }}</span>
                  <span class="text-ivory/30">·</span>
                  <span>{{ b.time_slot }}</span>
                  <span class="text-ivory/30">·</span>
                  <span>{{ b.guest_count }} {{ b.guest_count === 1 ? 'Guest' : 'Guests' }}</span>
                  <span class="text-ivory/30">·</span>
                  <span>Table <strong class="text-ivory font-medium">{{ b.assigned_table }}</strong></span>
                </div>

                <div v-if="b.preordered_items?.length" class="flex items-start gap-2 font-alegreya text-sm text-ivory/60 pt-0.5">
                  <UtensilsCrossed class="w-3.5 h-3.5 text-brass-300/80 flex-shrink-0 mt-1" />
                  <span class="truncate">{{ formatPreorders(b) }}</span>
                </div>

                <div
                  v-if="latestPaymentNote(b)"
                  class="mt-2 px-3.5 py-2.5 bg-obsidian-950/80 border border-ivory/10 rounded-sm text-xs font-alegreya text-ivory/75 inline-flex items-start gap-2"
                >
                  <AlertCircle class="w-3.5 h-3.5 text-brass-300 flex-shrink-0 mt-0.5" />
                  <span>
                    {{ latestPaymentNote(b) }}
                    <template v-if="isAutoCancelled(b)"> Non-refundable and non-reschedulable.</template>
                  </span>
                </div>

                <!-- Latest Patron Resolution Request Status Box -->
                <div
                  v-if="latestRequest(b)"
                  class="mt-2 px-4 py-3 bg-obsidian-950/80 border rounded-sm text-xs font-alegreya space-y-1 max-w-2xl"
                  :class="latestRequest(b).status === 'pending'
                    ? 'border-brass-400/35 text-brass-200'
                    : latestRequest(b).status === 'approved'
                      ? 'border-emerald-500/35 text-emerald-200'
                      : 'border-rose-500/35 text-rose-200'"
                >
                  <div class="flex flex-wrap items-center gap-2 font-sans">
                    <CheckCircle2 v-if="latestRequest(b).status === 'approved'" class="w-3.5 h-3.5 text-emerald-300 flex-shrink-0" />
                    <Scale v-else class="w-3.5 h-3.5 flex-shrink-0" />
                    <span class="uppercase font-semibold tracking-[0.16em] text-[10px]">
                      {{ formatRequestTypeLabel(latestRequest(b).request_type) }} — {{ latestRequest(b).status }}
                    </span>
                  </div>
                  <div v-if="latestRequest(b).request_type === 'reschedule' && latestRequest(b).requested_date" class="text-ivory/75">
                    Requested Slot: {{ latestRequest(b).requested_date }} at {{ latestRequest(b).requested_time_slot }}
                  </div>
                  <div v-if="latestRequest(b).request_type === 'refund' && latestRequest(b).refund_channel" class="text-ivory/75">
                    Payout: {{ latestRequest(b).refund_channel.toUpperCase() }} · {{ latestRequest(b).refund_account_name }} ({{ latestRequest(b).refund_account_number }})
                  </div>
                  <div v-if="latestRequest(b).admin_response" class="text-ivory/90 pt-0.5">
                    Staff Response: {{ latestRequest(b).admin_response }}
                  </div>
                  <div v-else-if="latestRequest(b).status === 'pending'" class="text-ivory/55">
                    Your request is queued for management verification.
                  </div>
                </div>
              </div>

              <div class="flex md:flex-col items-center md:items-end justify-between gap-4 pt-4 md:pt-0 border-t md:border-t-0 border-ivory/10 flex-shrink-0">
                <div class="md:text-right">
                  <div class="text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/45">Total Due</div>
                  <div class="font-alegreya text-xl sm:text-2xl text-ivory tabular-nums mt-0.5">
                    ₱{{ Number(b.total_amount || 0).toLocaleString() }}
                  </div>
                </div>

                <div class="flex flex-wrap items-center justify-end gap-2">
                  <button
                    v-if="canRequestResolution(b)"
                    type="button"
                    @click="openRequestModal(b)"
                    class="px-4 py-2 bg-ivory/95 text-obsidian-950 border border-ivory/95 font-sans text-[10px] font-semibold uppercase tracking-[0.18em] hover:bg-brass-300 hover:border-brass-300 inline-flex items-center gap-1.5 transition-all whitespace-nowrap"
                  >
                    <Scale class="w-3.5 h-3.5" />
                    <span>{{ isOriginalSlotPast(b) ? 'Dispute / Refund' : 'Appeal / Refund' }}</span>
                  </button>
                  <span
                    v-else-if="b.status === 'cancelled' && !isRefunded(b) && !isAutoCancelled(b) && !isVoided(b) && !pendingRequest(b) && isDisputeWindowExpired(b)"
                    class="text-[11px] font-alegreya text-ivory/45"
                  >
                    7-day dispute window closed
                  </span>

                  <button
                    v-if="['pending_payment','pending_verification','confirmed','cancelled'].includes(b.status)"
                    type="button"
                    @click="paymentBooking = b"
                    class="px-4 py-2 border border-ivory/25 text-ivory/85 font-sans text-[10px] uppercase tracking-[0.18em] hover:border-brass-300/70 hover:text-brass-300 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Upload class="w-3.5 h-3.5" />
                    <span>Add GCash Payment</span>
                  </button>

                  <button
                    type="button"
                    @click="emit('view-receipt', b)"
                    class="px-4 py-2 border border-ivory/25 text-ivory/85 font-sans text-[10px] uppercase tracking-[0.18em] hover:border-ivory/70 hover:text-ivory inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Receipt class="w-3.5 h-3.5" />
                    <span>View Receipt</span>
                  </button>
                </div>
              </div>
            </article>
          </div>

          <!-- Pagination (5 per page) -->
          <div v-if="totalPages > 1" class="pt-4 border-t border-ivory/10 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span class="font-alegreya text-sm text-ivory/55">
              Page {{ currentPage }} of {{ totalPages }} ({{ filteredBookings.length }} bookings)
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

    <PaymentUploadModal v-if="paymentBooking" :booking="paymentBooking" @close="paymentBooking = null" @saved="loadMyBookings()" />

    <!-- Appeal / Reschedule / Refund Request Modal -->
    <div
      v-if="requestModalBooking" role="dialog" aria-modal="true" aria-label="Booking request"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/85"
      @click.self="closeRequestModal"
    >
      <div
        ref="requestModalRef"
        class="w-full max-w-lg bg-obsidian-900 border border-ivory/15 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-400/70 to-transparent flex-shrink-0"></div>

        <!-- Modal Header -->
        <div class="px-6 py-4 border-b border-ivory/10 flex items-center justify-between gap-3 flex-shrink-0">
          <div>
            <div class="font-mono text-[11px] text-brass-300">{{ requestModalBooking.reservation_code }}</div>
            <h2 class="font-bacasime text-lg tracking-[0.14em] uppercase text-ivory mt-0.5">
              Request Resolution
            </h2>
          </div>
          <button aria-label="Close" type="button" @click="closeRequestModal" class="text-ivory/55 hover:text-ivory p-1 transition-colors">
            <X class="w-4 h-4" />
          </button>
        </div>

        <form @submit.prevent="handleSubmitRequest" novalidate class="p-6 space-y-4 text-xs overflow-y-auto">
          <p class="font-alegreya text-sm text-ivory/70 leading-relaxed">
            Online changes require 24 hours notice. Contact the restaurant for later changes. Refund approval and payout are separate steps.
          </p>
          <!-- Mode Tabs -->
          <div class="flex flex-wrap gap-1.5 font-sans text-[10px] uppercase tracking-[0.18em]">
            <button
              v-if="requestModalBooking.status !== 'cancelled'"
              type="button"
              @click="requestType = 'cancel'; requestFieldErrors = {}; requestModalError = ''"
              class="flex-1 min-w-[120px] py-2.5 px-2 border transition-colors text-center"
              :class="requestType === 'cancel'
                ? 'bg-ivory/95 text-obsidian-950 border-ivory/95 font-semibold'
                : 'bg-obsidian-950 border-ivory/15 text-ivory/60 hover:text-ivory hover:border-ivory/40'"
            >
              Request Cancel
            </button>
            <button
              v-if="requestModalBooking.status === 'cancelled' && !isOriginalSlotPast(requestModalBooking) && !isAutoCancelled(requestModalBooking) && !isVoided(requestModalBooking)"
              type="button"
              @click="requestType = 'appeal'; requestFieldErrors = {}; requestModalError = ''"
              class="flex-1 min-w-[120px] py-2.5 px-2 border transition-colors text-center"
              :class="requestType === 'appeal'
                ? 'bg-ivory/90 text-obsidian-950 border-ivory/90 font-semibold'
                : 'bg-obsidian-950 border-ivory/15 text-ivory/60 hover:text-ivory hover:border-ivory/40'"
            >
              Appeal Payment
            </button>
            <button
              type="button"
              v-if="!isAutoCancelled(requestModalBooking) && !isVoided(requestModalBooking)"
              @click="requestType = 'reschedule'; requestFieldErrors = {}; requestModalError = ''"
              class="flex-1 min-w-[120px] py-2.5 px-2 border transition-colors text-center"
              :class="requestType === 'reschedule'
                ? 'bg-ivory/90 text-obsidian-950 border-ivory/90 font-semibold'
                : 'bg-obsidian-950 border-ivory/15 text-ivory/60 hover:text-ivory hover:border-ivory/40'"
            >
              {{ isOriginalSlotPast(requestModalBooking) ? 'Appeal & Reschedule' : 'Reschedule' }}
            </button>
            <button
              type="button"
              v-if="requestModalBooking.status === 'cancelled' && requestModalBooking.payments?.some(p => p.status === 'verified')"
              @click="requestType = 'refund'; requestFieldErrors = {}; requestModalError = ''"
              class="flex-1 min-w-[120px] py-2.5 px-2 border transition-colors text-center"
              :class="requestType === 'refund'
                ? 'bg-ivory/90 text-obsidian-950 border-ivory/90 font-semibold'
                : 'bg-obsidian-950 border-ivory/15 text-ivory/60 hover:text-ivory hover:border-ivory/40'"
            >
              {{ isOriginalSlotPast(requestModalBooking) ? 'Appeal & Refund' : 'Request Refund' }}
            </button>
          </div>

          <p class="font-alegreya text-sm text-ivory/65 leading-relaxed">
            <template v-if="requestType === 'cancel'">
              Let our team know why you wish to cancel this reservation. If you have already submitted a deposit, please reach out or include refund notes below.
            </template>
            <template v-else-if="requestType === 'appeal'">
              If your transfer went through and was rejected by mistake, submit a clearer screenshot or reference number so an administrator can review it. Restoring a booking depends on available tables and food.
            </template>
            <template v-else-if="requestType === 'reschedule'">
              <template v-if="isOriginalSlotPast(requestModalBooking)">
                Your original seating time has passed. Request a new date at {{ requestModalBooking.dining_area }}. An administrator will check availability and your verified payments before approving the change.
              </template>
              <template v-else>
                Request a new date and seating time at {{ requestModalBooking.dining_area }}. An administrator will check availability and your verified payments before approving the change.
              </template>
            </template>
            <template v-else>
              Provide your payout details and transfer proof so an administrator can review your request. Refunds are limited to verified payments that have not already been refunded; approval and payout are recorded separately.
            </template>
          </p>

          <!-- Reschedule Fields -->
          <template v-if="requestType === 'reschedule'">
            <div :data-error="Boolean(requestFieldErrors.requested_date)">
              <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/55 mb-1.5">
                New Dining Date
              </label>
              <input
                v-model="requestForm.requested_date"
                :min="tomorrowStr"
                :max="maxDateStr"
                type="date"
                @input="clearReqError('requested_date')"
                class="w-full bg-obsidian-950 border px-3 py-2 text-base sm:text-xs font-mono text-ivory focus:outline-none transition-colors"
                :class="requestFieldErrors.requested_date ? 'border-rose-500' : 'border-ivory/20 focus:border-ivory/70'"
              />
              <p v-if="requestFieldErrors.requested_date" class="mt-1 text-[11px] text-rose-400">
                {{ requestFieldErrors.requested_date }}
              </p>
            </div>

            <div :data-error="Boolean(requestFieldErrors.requested_time_slot)">
              <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/55 mb-1.5">
                Available Time Slots
              </label>
              <div v-if="isLoadingSlots" class="text-[11px] font-mono text-brass-300 inline-flex items-center gap-1.5">
                <Loader2 class="w-3.5 h-3.5 animate-spin" />
                <span>Checking availability...</span>
              </div>
              <div v-else-if="slotLoadError" class="p-2.5 bg-rose-950/50 border border-rose-500/40 text-rose-200 text-[11px]">
                {{ slotLoadError }}
              </div>
              <div v-else class="flex flex-wrap gap-1.5">
                <button
                  v-for="slot in rescheduleSlots"
                  :key="slot.time_slot"
                  type="button"
                  :disabled="!slot.is_available"
                  @click="requestForm.requested_time_slot = slot.time_slot; clearReqError('requested_time_slot')"
                  class="px-3 py-1.5 border font-mono text-[11px] transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
                  :class="requestForm.requested_time_slot === slot.time_slot
                    ? 'bg-ivory/90 text-obsidian-950 border-ivory/90 font-semibold'
                    : 'bg-obsidian-950 border-ivory/20 text-ivory/80 hover:border-ivory/60'"
                >
                  {{ slot.display_time }} ({{ slot.remaining_tables }} left)
                </button>
              </div>
              <p v-if="requestFieldErrors.requested_time_slot" class="mt-1 text-[11px] text-rose-400">
                {{ requestFieldErrors.requested_time_slot }}
              </p>
            </div>
          </template>

          <!-- Refund Payout Fields -->
          <template v-if="requestType === 'refund'">
            <div>
              <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/55 mb-1.5">
                Refund Channel
              </label>
              <LuxSelect
                v-model="requestForm.refund_channel"
                :options="REFUND_CHANNELS"
                trigger-class="text-base sm:text-xs"
              />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div :data-error="Boolean(requestFieldErrors.refund_account_name)">
                <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/55 mb-1.5">
                  Account Name
                </label>
                <input
                  v-model="requestForm.refund_account_name"
                  type="text"
                  @input="clearReqError('refund_account_name')"
                  placeholder="Full name on account"
                  class="w-full bg-obsidian-950 border px-3 py-2 text-base sm:text-xs text-ivory placeholder:text-ivory/35 focus:outline-none transition-colors"
                  :class="requestFieldErrors.refund_account_name ? 'border-rose-500' : 'border-ivory/20 focus:border-ivory/70'"
                />
                <p v-if="requestFieldErrors.refund_account_name" class="mt-1 text-[11px] text-rose-400">
                  {{ requestFieldErrors.refund_account_name }}
                </p>
              </div>

              <div :data-error="Boolean(requestFieldErrors.refund_account_number)">
                <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/55 mb-1.5">
                  Account / Mobile No.
                </label>
                <input
                  v-model="requestForm.refund_account_number"
                  type="text"
                  @input="clearReqError('refund_account_number')"
                  placeholder="e.g. 09XX XXX XXXX"
                  class="w-full bg-obsidian-950 border px-3 py-2 text-base sm:text-xs font-mono text-ivory placeholder:text-ivory/35 focus:outline-none transition-colors"
                  :class="requestFieldErrors.refund_account_number ? 'border-rose-500' : 'border-ivory/20 focus:border-ivory/70'"
                />
                <p v-if="requestFieldErrors.refund_account_number" class="mt-1 text-[11px] text-rose-400">
                  {{ requestFieldErrors.refund_account_number }}
                </p>
              </div>
            </div>
          </template>

          <!-- Optional Re-Submitted Proof & Reference (Available across Appeal, Reschedule, and Refund) -->
          <div>
            <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/55 mb-1.5">
              Payment Reference # (Optional)
            </label>
            <input
              v-model="requestForm.payment_reference_no"
              type="text"
              placeholder="Transaction reference from receipt"
              class="w-full bg-obsidian-950 border border-ivory/20 px-3 py-2 text-base sm:text-xs font-mono text-ivory placeholder:text-ivory/35 focus:outline-none focus:border-ivory/70 transition-colors"
            />
          </div>

          <div :data-error="Boolean(requestFieldErrors.proof_file)">
            <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/55 mb-1.5">
              Attach Clearer Proof Screenshot (Optional)
            </label>
            <div class="flex flex-wrap items-center gap-3">
              <label class="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 border border-ivory/25 text-ivory/85 font-sans text-[10px] uppercase tracking-[0.2em] hover:border-ivory/65 hover:text-ivory transition-colors">
                <Upload class="w-3.5 h-3.5" />
                <span>{{ isPreparingProof ? 'Preparing...' : requestForm.proofName ? 'Change File' : 'Upload Proof' }}</span>
                <input type="file" accept="image/*,.avif,.webp,.jpg,.jpeg,.png,.pdf" class="hidden" @change="handleAppealProofPick" />
              </label>
              <span v-if="requestForm.proofName" class="text-[11px] font-mono text-emerald-300 truncate max-w-[220px]">
                {{ requestForm.proofName }}
              </span>
            </div>
            <p v-if="requestFieldErrors.proof_file" class="mt-1 text-[11px] text-rose-400">
              {{ requestFieldErrors.proof_file }}
            </p>
          </div>

          <!-- Reason / Message -->
          <div :data-error="Boolean(requestFieldErrors.reason)">
            <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/55 mb-1.5">
              {{ requestType === 'cancel' ? 'Reason for Cancellation' : requestType === 'appeal' ? 'Why This Payment Is Valid' : requestType === 'reschedule' ? 'Reschedule Note' : 'Reason for Refund' }}
            </label>
            <textarea
              v-model="requestForm.reason"
              rows="3"
              maxlength="600"
              @input="clearReqError('reason')"
              :placeholder="requestType === 'appeal'
                ? 'e.g. Payment was deducted via GCash at 1:12 PM under ref #123456.'
                : requestType === 'reschedule'
                  ? 'e.g. Booking was auto-cancelled before verification; requesting new date above.'
                  : 'e.g. Payment was transferred; kindly review my refund request for the account above.'"
              class="w-full bg-obsidian-950 border px-3 py-2 text-base sm:text-xs text-ivory placeholder:text-ivory/35 focus:outline-none transition-colors"
              :class="requestFieldErrors.reason ? 'border-rose-500' : 'border-ivory/20 focus:border-ivory/70'"
            ></textarea>
            <p v-if="requestFieldErrors.reason" class="mt-1 text-[11px] text-rose-400">
              {{ requestFieldErrors.reason }}
            </p>
          </div>

          <p v-if="requestModalError" role="alert" :data-error="true" class="p-3 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs">
            {{ requestModalError }}
          </p>

          <div class="pt-3 border-t border-ivory/10 flex items-center justify-end gap-2.5">
            <button aria-label="Close"
              type="button"
              @click="closeRequestModal"
              :disabled="isSubmittingRequest || isPreparingProof"
              class="px-4 py-2 font-sans text-[10px] uppercase tracking-[0.2em] text-ivory/60 hover:text-ivory transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              :disabled="isSubmittingRequest || isPreparingProof"
              class="px-5 py-2.5 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-300 hover:border-brass-300 active:scale-[0.98] inline-flex items-center gap-1.5 disabled:opacity-50 transition-all"
            >
              <Loader2 v-if="isSubmittingRequest" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ isSubmittingRequest ? 'Submitting...' : 'Submit Request' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
