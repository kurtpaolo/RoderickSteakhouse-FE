<script setup>
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { Loader2, X, Receipt, Check, Ban, ZoomIn, RotateCcw, CalendarX, FileImage, UtensilsCrossed, Scale } from 'lucide-vue-next'
import api from '../../composables/useApi'
import { useAuth } from '../../composables/useAuth'
import { useAdminData } from '../../composables/useAdminData'
import { scrollToFirstError } from '../../utils/formScroll'
import AdminHeader from '../../components/admin/AdminHeader.vue'
import ReceiptModal from '../../components/ui/ReceiptModal.vue'
import LuxSelect from '../../components/ui/LuxSelect.vue'

const router = useRouter()
const { logout } = useAuth()
const { serviceDate, stats, reservations, tables, isLoading, loadError, loadOverview, syncAdminCache, tablesForReservation, clearAdminData } = useAdminData()

const statusFilter = ref('all')
const currentPage = ref(1)
const PAGE_SIZE = 10
const activeBooking = ref(null)
const decisionTables = ref([])
const selectedTableId = ref(null)
const actionMode = ref(null) // null | 'reject' | 'void'
const rejectReason = ref('Invalid payment screenshot.')
const voidReason = ref('Voided by management.')
const requestResponseNote = ref('')
const isProcessing = ref(false)
const modalError = ref('')
const fieldErrors = ref({})
const bannerMessage = ref('')

const isReceiptOpen = ref(false)
const activeReceipt = ref(null)
const zoomedProofUrl = ref(null)
const brokenProofs = ref({})
const serviceAction = async (action) => {
  if (!activeBooking.value) return
  isProcessing.value = true
  try {
    const response = await api.post(`/admin/reservations/${activeBooking.value.id}/service`, { action, reason: 'Recorded at the host stand' })
    activeBooking.value = response.data.data
    await loadOverview(true)
  } catch (err) { modalError.value = err?.response?.data?.message || 'Unable to record service status.' }
  finally { isProcessing.value = false }
}

const paymentDecisionNote = ref('')
const payoutAmount = ref('')
const payoutReference = ref('')
const paymentAction = async (action) => {
  if (!activePayment.value || !activeBooking.value) return
  isProcessing.value = true
  modalError.value = ''
  try {
    const id = activeBooking.value.id
    const refund = action === 'refund'
    await api.post(`/admin/payments/${activePayment.value.id}/${refund ? 'refund' : 'review'}`, refund
      ? { amount: payoutAmount.value, reference: payoutReference.value.trim(), reason: paymentDecisionNote.value.trim() }
      : { decision: action, reason: paymentDecisionNote.value.trim() })
    await loadOverview(true)
    activeBooking.value = (await api.get(`/reservations/${activeBooking.value.reservation_code}`)).data.data
    paymentDecisionNote.value = ''; payoutAmount.value = ''; payoutReference.value = ''
  } catch (err) { modalError.value = err?.response?.data?.message || 'Unable to record payment action.' }
  finally { isProcessing.value = false }
}

const activePaymentIndex = ref(0)
const bookingModalRef = ref(null)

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
  return (booking?.requests || []).find(r => r.status === 'pending') || null
}

const activePendingRequest = computed(() => pendingRequestFor(activeBooking.value))

const activeLatestRequest = computed(() => {
  const list = activeBooking.value?.requests || []
  return list[0] || null
})

const activeTablesForDecision = computed(() => decisionTables.value)

const openRequestsCount = computed(() => {
  return reservations.value.filter(b => Boolean(pendingRequestFor(b))).length
})

const openRequestsLabel = computed(() => {
  const count = openRequestsCount.value
  return count > 99 ? '99+' : String(count)
})

const filteredBookings = computed(() => {
  if (statusFilter.value === 'all') return reservations.value
  if (statusFilter.value === 'pending_verification') return reservations.value.filter(b => b.status === 'pending_verification' || b.payments?.some(p => p.status === 'pending_verification'))
  if (statusFilter.value === 'requests') return reservations.value.filter(b => Boolean(pendingRequestFor(b)))
  return reservations.value.filter(b => b.status === statusFilter.value)
})

const pendingCountLabel = computed(() => {
  const count = Number(stats.value.pending_count || 0)
  return count > 99 ? '99+' : String(count)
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

const openBookingModal = async (booking) => {
  activeBooking.value = booking
  actionMode.value = null
  activePaymentIndex.value = 0
  rejectReason.value = 'Invalid payment screenshot.'
  voidReason.value = 'Voided by management.'
  requestResponseNote.value = ''
  modalError.value = ''
  fieldErrors.value = {}

  try { activeBooking.value = (await api.get(`/reservations/${booking.reservation_code}`)).data.data } catch { modalError.value = 'Unable to load current payment totals.' }
  decisionTables.value = []
  selectedTableId.value = null
  const req = pendingRequestFor(booking)
  try {
    const response = await api.get('/admin/free-tables', { params: {
      reservation_id: booking.id, date: req?.requested_date || booking.reservation_date, slot: req?.requested_time_slot || booking.time_slot,
    } })
    decisionTables.value = response.data.data || []
    selectedTableId.value = decisionTables.value.find(t => t.id === booking.dining_table_id)?.id || decisionTables.value[0]?.id || null
  } catch { modalError.value = 'Unable to load current table availability. Close and try again.' }

}

const closeModal = () => {
  if (isProcessing.value) return
  activeBooking.value = null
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

  isProcessing.value = true
  try {
    const bookingId = activeBooking.value.id
    const response = await api.post(`/admin/reservations/${bookingId}/approve`, {
      dining_table_id: selectedTableId.value,
    })
    const updated = response.data.data
    const idx = reservations.value.findIndex(r => r.id === bookingId)
    if (idx >= 0) reservations.value[idx] = updated

    const tbl = tables.value.find(t => t.id === selectedTableId.value)
    if (tbl) tbl.status = 'reserved'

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
    isProcessing.value = false
  }
}

const handleConfirmVoid = async () => {
  if (!activeBooking.value) return
  modalError.value = ''
  fieldErrors.value = {}

  isProcessing.value = true
  try {
    const bookingId = activeBooking.value.id
    const prevTableId = activeBooking.value.dining_table_id
    const response = await api.post(`/admin/reservations/${bookingId}/void`, {
      reason: voidReason.value.trim() || 'Voided by management.',
    })
    const updated = response.data.data
    const idx = reservations.value.findIndex(r => r.id === bookingId)
    if (idx >= 0) reservations.value[idx] = updated

    if (prevTableId) {
      const stillActive = reservations.value.some(
        r => r.id !== bookingId && r.dining_table_id === prevTableId && ['confirmed', 'seated'].includes(r.status)
      )
      if (!stillActive) {
        const tbl = tables.value.find(t => t.id === prevTableId)
        if (tbl && tbl.status !== 'maintenance') tbl.status = 'available'
      }
    }

    activeBooking.value = updated
    actionMode.value = null
    syncAdminCache()
    bannerMessage.value = `Voided ${updated.reservation_code}.`
  } catch (err) {
    modalError.value = err?.response?.data?.message || 'Unable to void reservation.'
    await scrollBookingModalError()
  } finally {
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

  isProcessing.value = true
  try {
    const payload = {
      decision,
      admin_response: requestResponseNote.value.trim() || null,
    }
    if (decision === 'approve' && (req.request_type === 'appeal' || req.request_type === 'reschedule')) {
      payload.dining_table_id = selectedTableId.value
    }

    const response = await api.post(`/admin/reservation-requests/${req.id}/resolve`, payload)
    const updated = response.data.data
    const idx = reservations.value.findIndex(r => r.id === booking.id)
    if (idx >= 0) reservations.value[idx] = updated

    if (decision === 'approve' && payload.dining_table_id) {
      const tbl = tables.value.find(t => t.id === payload.dining_table_id)
      if (tbl) tbl.status = 'reserved'
    }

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
  }
}

const formatRequestType = (type) => {
  if (type === 'cancel') return 'Cancellation'
  if (type === 'appeal') return 'Payment Appeal'
  if (type === 'reschedule') return 'Reschedule'
  if (type === 'refund') return 'Refund'
  return 'Request'
}

const openReceipt = async (booking) => {
  activeReceipt.value = (await api.get(`/reservations/${booking.reservation_code}`)).data.data
  isReceiptOpen.value = true
}

const formatPreordersSummary = (booking) => {
  const items = booking.preordered_items || []
  if (!items.length) return 'Table only'
  if (items.length === 1) return `${items[0].quantity}x ${items[0].item_name}`
  return `${items[0].quantity}x ${items[0].item_name} +${items.length - 1} more`
}

const statusClass = (status) => {
  if (status === 'confirmed') return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/35'
  if (status === 'completed') return 'bg-ivory/10 text-ivory/80 border-ivory/25'
  if (status === 'cancelled') return 'bg-rose-500/10 text-rose-300 border-rose-500/40'
  return 'bg-brass-400/10 text-brass-300 border-brass-400/45'
}
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory flex flex-col">
    <AdminHeader />
    <label class="block px-6 pt-5 text-xs text-ivory">Service date <input v-model="serviceDate" type="date" @change="loadOverview(true)" class="ml-3 p-2 bg-obsidian-900 border border-ivory/20" /></label>

    <main class="flex-1 max-w-[1440px] w-full mx-auto px-5 sm:px-10 lg:px-14 py-7 space-y-6">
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
              { id: 'pending_verification', label: `Pending (${pendingCountLabel})` },
              { id: 'requests', label: 'Requests', badge: openRequestsCount > 0 ? openRequestsLabel : '' },
              { id: 'confirmed', label: 'Confirmed' },
              { id: 'cancelled', label: 'Cancelled' }
            ]"
            :key="tab.id"
            @click="statusFilter = tab.id"
            class="px-3.5 py-2 border transition-colors inline-flex items-center gap-2"
            :class="statusFilter === tab.id
              ? 'bg-ivory/90 text-obsidian-950 border-ivory/90 font-semibold'
              : tab.badge
                ? 'bg-brass-400/10 border-brass-400/55 text-brass-200 hover:border-brass-300 hover:text-ivory'
                : 'bg-obsidian-900 border-ivory/15 text-ivory/60 hover:text-ivory hover:border-ivory/35'"
          >
            <span>{{ tab.label }}</span>
            <span
              v-if="tab.badge"
              class="px-1.5 py-0.5 font-mono text-[9px] font-bold leading-none tracking-normal"
              :class="statusFilter === tab.id ? 'bg-obsidian-950 text-ivory' : 'bg-brass-300 text-obsidian-950'"
            >
              {{ tab.badge }}
            </span>
          </button>
        </div>
      </div>

      <div v-if="statusFilter === 'cancelled'" class="text-[11px] font-mono text-ivory/55">
        Cancelled bookings past 30 days of their reserved date are automatically hard-deleted.
      </div>
      <div v-if="loadError" class="p-3.5 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs">
        {{ loadError }}
      </div>
      <div v-if="bannerMessage" class="p-3.5 bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs flex items-center justify-between">
        <span>{{ bannerMessage }}</span>
        <button @click="bannerMessage = ''" class="text-emerald-300 hover:text-ivory"><X class="w-4 h-4" /></button>
      </div>

      <!-- Loading Skeleton -->
      <div v-if="isLoading" class="border border-ivory/15 bg-obsidian-900 overflow-hidden animate-pulse">
        <div v-for="n in 5" :key="n" class="p-4 border-b border-ivory/10 last:border-b-0 flex items-center justify-between gap-4">
          <div class="h-4 bg-obsidian-800 w-1/4"></div>
          <div class="h-4 bg-obsidian-800 w-1/4"></div>
          <div class="h-4 bg-obsidian-800 w-1/6"></div>
          <div class="h-7 bg-obsidian-800 w-20"></div>
        </div>
      </div>

      <!-- Empty State -->
      <div v-else-if="filteredBookings.length === 0" class="py-16 px-4 flex flex-col items-center justify-center gap-3 text-center text-xs text-ivory/55 bg-obsidian-900 border border-ivory/15">
        <CalendarX class="w-7 h-7 text-ivory/35" />
        <span class="font-sans uppercase tracking-[0.2em] text-[10px]">No bookings found</span>
      </div>

      <!-- Editorial Bookings Table -->
      <div v-else class="space-y-4">
        <div class="overflow-x-auto border border-ivory/15 bg-obsidian-900">
          <table class="w-full text-left text-xs">
            <thead class="bg-obsidian-950 border-b border-ivory/10 text-ivory/55 font-sans uppercase text-[10px] tracking-[0.22em]">
              <tr>
                <th class="px-4 py-3.5 font-medium">Guest</th>
                <th class="px-4 py-3.5 font-medium">Zone &amp; Schedule</th>
                <th class="px-4 py-3.5 font-medium">Pre-Orders</th>
                <th class="px-4 py-3.5 font-medium">Payment</th>
                <th class="px-4 py-3.5 font-medium">Status</th>
                <th class="px-4 py-3.5 font-medium text-right">Details</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ivory/10 text-xs">
              <tr v-for="b in paginatedBookings" :key="b.id" class="hover:bg-ivory/[0.03] transition-colors">
                <td class="px-4 py-4">
                  <div class="font-alegreya text-[15px] text-ivory leading-snug">{{ b.customer?.name || 'Guest' }}</div>
                  <div class="text-[11px] font-mono text-ivory/55 mt-0.5">{{ b.guest_count }} Guests</div>
                </td>
                <td class="px-4 py-4">
                  <div class="text-ivory/90">{{ b.dining_area }}</div>
                  <div class="text-[11px] font-mono text-ivory/55 mt-0.5">{{ b.reservation_date }} • {{ b.time_slot }}</div>
                </td>
                <td class="px-4 py-4 text-[11px]">
                  <span :class="b.preordered_items?.length ? 'text-ivory/90' : 'text-ivory/45 italic'">
                    {{ formatPreordersSummary(b) }}
                  </span>
                </td>
                <td class="px-4 py-4 font-mono text-[11px]">
                  <div class="text-brass-300 font-semibold">₱{{ Number(b.total_amount).toLocaleString() }}</div>
                  <div v-if="b.payments?.[0]" class="text-[10px] text-ivory/50 uppercase mt-0.5">
                    {{ b.payments[0].payment_method }}
                  </div>
                </td>
                <td class="px-4 py-4">
                  <span class="inline-block px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider border" :class="statusClass(b.status)">
                    {{ b.status }}
                  </span>
                  <div v-if="pendingRequestFor(b)" class="mt-1.5">
                    <span class="inline-block px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider border border-brass-400/55 bg-brass-400/15 text-brass-200">
                      {{ formatRequestType(pendingRequestFor(b).request_type) }}
                    </span>
                  </div>
                  <div v-else-if="b.status === 'confirmed'" class="text-[10px] font-mono text-ivory/65 mt-1.5">
                    Table {{ b.assigned_table }}
                  </div>
                </td>
                <td class="px-4 py-4 text-right">
                  <button
                    @click="openBookingModal(b)"
                    class="px-3.5 py-1.5 border border-ivory/25 text-ivory/80 font-sans text-[10px] uppercase tracking-[0.2em] hover:border-ivory/70 hover:text-ivory transition-colors whitespace-nowrap"
                  >
                    Inspect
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

    <!-- Wide 3-Column No-Scroll Booking Detail Modal -->
    <div
      v-if="activeBooking" role="dialog" aria-modal="true" aria-label="Booking review"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/85"
      @click.self="closeModal"
    >
      <div ref="bookingModalRef" class="w-full max-w-5xl bg-obsidian-900 border border-ivory/15 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-400/70 to-transparent flex-shrink-0"></div>

        <!-- Modal Header -->
        <div class="px-6 py-4 border-b border-ivory/10 flex items-center justify-between gap-3 flex-shrink-0">
          <div class="flex items-center gap-3">
            <span class="font-mono text-sm font-semibold tracking-wider text-ivory">{{ activeBooking.reservation_code }}</span>
            <span class="px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider border" :class="statusClass(activeBooking.status)">
              {{ activeBooking.status }}
            </span>
          </div>
          <button aria-label="Close" @click="closeModal" class="text-ivory/55 hover:text-ivory p-1 transition-colors"><X class="w-4 h-4" /></button>
        </div>

        <div class="p-5 overflow-y-auto lg:overflow-visible">
          <!-- 3-Column Wide Grid matching 1+7 | 2,3,4 | 5,6 Layout -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs lg:h-[520px]">
            <!-- Column 1 (Boxes 1 & 7): Payment Proof Frame + Proof Meta Footer -->
            <div class="lg:col-span-4 bg-obsidian-950 border border-ivory/15 p-3 flex flex-col gap-2.5 min-h-[340px] lg:min-h-0">
              <!-- Multi-payment switcher (only when >1 payment) -->
              <div v-if="(activeBooking.payments?.length || 0) > 1" class="flex items-center justify-between gap-2 flex-shrink-0">
                <span class="text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/50">Payment Proof</span>
                <div class="flex items-center gap-1 font-mono text-[10px]">
                  <button
                    v-for="(p, idx) in activeBooking.payments"
                    :key="p.id"
                    type="button"
                    @click="activePaymentIndex = idx"
                    class="px-2 py-0.5 border transition-colors"
                    :class="activePaymentIndex === idx
                      ? 'bg-ivory/90 text-obsidian-950 border-ivory/90 font-semibold'
                      : 'bg-obsidian-900 border-ivory/20 text-ivory/60 hover:text-ivory'"
                  >
                    #{{ idx + 1 }}
                  </button>
                </div>
              </div>

              <!-- Box 1: Tall Payment Proof Viewport -->
              <div class="flex-1 min-h-[240px] border border-ivory/10 bg-obsidian-900 overflow-hidden flex items-center justify-center relative">
                <template v-if="activePayment?.proof_url">
                  <iframe
                    v-if="isPdfUrl(activePayment.proof_url)"
                    :src="activePayment.proof_url"
                    class="w-full h-full border-0"
                    title="Payment proof PDF"
                  ></iframe>
                  <button
                    v-else-if="!brokenProofs[activePayment.id]"
                    type="button"
                    @click="zoomedProofUrl = activePayment.proof_url"
                    class="group relative w-full h-full flex items-center justify-center hover:bg-obsidian-950/40 transition-colors"
                  >
                    <img
                      :src="activePayment.proof_url"
                      alt="Payment proof"
                      @error="brokenProofs[activePayment.id] = true"
                      class="max-h-full max-w-full w-auto h-full object-contain"
                    />
                    <span class="absolute bottom-2.5 right-2.5 px-2.5 py-1 bg-obsidian-950/90 border border-ivory/25 text-[10px] font-sans uppercase tracking-[0.18em] text-ivory inline-flex items-center gap-1.5 opacity-90 group-hover:opacity-100 group-hover:border-ivory/60 transition-all">
                      <ZoomIn class="w-3 h-3" />
                      <span>Expand</span>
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

              <!-- Box 7: Compact Payment Method / Ref / Receipt Footer -->
              <div class="bg-obsidian-900 border border-ivory/10 px-3 py-2.5 font-mono text-[11px] space-y-1 flex-shrink-0">
                <div class="flex items-center justify-between gap-2">
                  <span class="uppercase font-semibold text-ivory">
                    {{ activePayment?.payment_method || 'No payment' }}
                  </span>
                  <span class="text-ivory/55 truncate">
                    {{ activePayment?.payment_reference_no || 'No ref #' }}
                  </span>
                </div>
                <div class="flex items-center justify-between gap-2 text-[10px]">
                  <span class="text-brass-300 truncate">
                    {{ activePayment?.receipt_number ? `Receipt: ${activePayment.receipt_number}` : 'Receipt pending' }}
                  </span>
                  <span v-if="activePayment?.status" class="uppercase text-ivory/55">
                    {{ activePayment.status }}
                  </span>
                </div>
                <div v-if="activePayment?.admin_notes" class="text-[10px] text-brass-300 truncate" :title="activePayment.admin_notes">
                  Note: {{ activePayment.admin_notes }}
                </div>
              </div>
            </div>

            <!-- Column 2 (Boxes 2, 3, 4): Guest | Zone & Schedule | Payment Summary -->
            <div class="lg:col-span-4 flex flex-col gap-3 min-h-0">
              <!-- Box 2: Guest -->
              <div class="p-4 bg-obsidian-950 border border-ivory/15 space-y-1">
                <div class="text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/50">Guest</div>
                <div class="font-alegreya text-base text-ivory truncate pt-0.5">{{ activeBooking.customer?.name || 'Guest' }}</div>
                <div class="font-mono text-[11px] text-ivory/60">
                  {{ activeBooking.guest_count }} Guests • {{ activeBooking.customer?.phone || 'No phone' }}
                </div>
                <div class="font-mono text-[11px] text-ivory/55 truncate">{{ activeBooking.customer?.email }}</div>
              </div>

              <!-- Box 3: Zone & Schedule -->
              <div class="p-4 bg-obsidian-950 border border-ivory/15 space-y-1">
                <div class="text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/50">Zone &amp; Schedule</div>
                <div class="font-alegreya text-[15px] text-ivory truncate pt-0.5">{{ activeBooking.dining_area }}</div>
                <div class="font-mono text-[11px] text-ivory/60">{{ activeBooking.reservation_date }} @ {{ activeBooking.time_slot }}</div>
                <div class="font-mono text-[11px] text-brass-300 pt-0.5">
                  Table: <span class="font-semibold">{{ activeBooking.assigned_table }}</span>
                </div>
                <div v-if="activeBooking.special_requests" class="text-[11px] text-brass-300/90 pt-1 leading-relaxed break-words whitespace-pre-wrap">
                  Note: {{ activeBooking.special_requests }}
                </div>
              </div>

              <!-- Box 4: Payment Summary -->
              <div class="flex-1 p-4 bg-obsidian-950 border border-ivory/15 flex flex-col justify-between gap-2">
                <div class="text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/50">Payment Summary</div>
                <div class="space-y-1.5 font-mono text-[11px]">
                  <div class="flex justify-between text-ivory/60">
                    <span>Table Charge</span>
                    <span>₱{{ Number(activeBooking.table_deposit_amount || 0).toLocaleString() }}</span>
                  </div>
                  <div class="flex justify-between text-ivory/60">
                    <span>Pre-Order Total</span>
                    <span>₱{{ Number(activeBooking.meal_deposit_amount || 0).toLocaleString() }}</span>
                  </div>
                  <div class="flex justify-between text-brass-300 font-semibold text-xs pt-2.5 border-t border-ivory/10">
                    <span>Total Due</span>
                    <span>₱{{ Number(activeBooking.total_amount).toLocaleString() }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Column 3 (Boxes 5 & 6): Pre-Ordered Items | Decision & Void Actions -->
            <div class="lg:col-span-4 flex flex-col gap-3 min-h-0">
              <!-- Box 5: Pre-Ordered Items -->
              <div class="flex-1 min-h-[160px] p-4 bg-obsidian-950 border border-ivory/15 flex flex-col gap-2.5 overflow-hidden">
                <div class="flex items-center justify-between gap-2 flex-shrink-0">
                  <span class="text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/50">Pre-Ordered Items</span>
                  <span v-if="activeBooking.preordered_items?.length" class="text-[10px] font-mono text-ivory/50">
                    {{ activeBooking.preordered_items.length }} {{ activeBooking.preordered_items.length === 1 ? 'item' : 'items' }}
                  </span>
                </div>

                <div v-if="activeBooking.preordered_items?.length" class="flex-1 overflow-y-auto pr-1 space-y-2.5">
                  <div
                    v-for="meal in activeBooking.preordered_items"
                    :key="meal.id"
                    class="text-[11px] pb-2.5 border-b border-ivory/10 last:border-b-0 last:pb-0"
                  >
                    <div class="flex justify-between gap-2 text-ivory">
                      <span class="truncate"><strong class="text-brass-300 font-mono">{{ meal.quantity }}x</strong> {{ meal.item_name }}</span>
                      <span class="font-mono text-brass-300 flex-shrink-0">₱{{ Number(meal.subtotal).toLocaleString() }}</span>
                    </div>
                    <div v-if="meal.cooking_preference || meal.special_instructions" class="text-[10px] text-emerald-300/90 font-mono truncate mt-0.5">
                      {{ [meal.cooking_preference, meal.special_instructions].filter(Boolean).join(' • ') }}
                    </div>
                  </div>
                </div>
                <div v-else class="flex-1 flex flex-col items-center justify-center gap-2 text-center">
                  <UtensilsCrossed class="w-6 h-6 text-ivory/30" />
                  <span class="text-[11px] text-ivory/50 italic">Table reservation only</span>
                </div>
              </div>

              <!-- Box 6: Decision & Actions -->
              <div class="p-4 bg-obsidian-950 border border-ivory/15 space-y-3 flex-shrink-0">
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
                  <p v-if="modalError" role="alert" :data-error="true" class="p-2.5 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-[11px]">
                    {{ modalError }}
                  </p>
                  <div class="flex justify-end gap-2">
                    <button @click="actionMode = null; modalError = ''; fieldErrors = {}" :disabled="isProcessing" class="px-3 py-2 text-[10px] font-sans uppercase tracking-[0.2em] text-ivory/60 hover:text-ivory transition-colors">
                      Back
                    </button>
                    <button
                      @click="handleConfirmReject"
                      :disabled="isProcessing"
                      class="px-4 py-2 bg-rose-600 text-ivory font-sans text-[10px] font-semibold uppercase tracking-[0.2em] hover:bg-rose-500 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                    >
                      <Loader2 v-if="isProcessing" class="w-3.5 h-3.5 animate-spin" />
                      <span>Confirm Reject</span>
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
                      placeholder="e.g. Guest requested cancellation"
                      class="w-full bg-obsidian-900 border border-rose-500/40 px-3 py-2 text-base sm:text-xs text-ivory placeholder:text-ivory/35 focus:outline-none focus:border-rose-400 transition-colors"
                    />
                  </div>
                  <p v-if="modalError" role="alert" :data-error="true" class="p-2.5 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-[11px]">
                    {{ modalError }}
                  </p>
                  <div class="flex justify-end gap-2">
                    <button @click="actionMode = null; modalError = ''" :disabled="isProcessing" class="px-3 py-2 text-[10px] font-sans uppercase tracking-[0.2em] text-ivory/60 hover:text-ivory transition-colors">
                      Back
                    </button>
                    <button
                      @click="handleConfirmVoid"
                      :disabled="isProcessing"
                      class="px-4 py-2 bg-rose-600 text-ivory font-sans text-[10px] font-semibold uppercase tracking-[0.2em] hover:bg-rose-500 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                    >
                      <Loader2 v-if="isProcessing" class="w-3.5 h-3.5 animate-spin" />
                      <span>Confirm Void</span>
                    </button>
                  </div>
                </div>

                <section v-if="activePayment && !actionMode" class="border border-ivory/20 p-3 space-y-3">
                  <h3 class="text-sm">Payment review</h3>
                  <label class="block text-xs">Decision / payout reason<textarea v-model="paymentDecisionNote" maxlength="500" class="w-full p-2 bg-obsidian-950 border border-ivory/20"></textarea></label>
                  <div v-if="['pending_verification','rejected'].includes(activePayment.status)" class="flex gap-2">
                    <button type="button" :disabled="isProcessing || !paymentDecisionNote.trim()" @click="paymentAction('verify')" class="border p-2 text-xs">Verify this payment</button>
                    <button type="button" :disabled="isProcessing || !paymentDecisionNote.trim()" @click="paymentAction('reject')" class="border p-2 text-xs">Reject this payment</button>
                  </div>
                  <div v-if="activePayment.status === 'verified'" class="space-y-2">
                    <p class="text-xs">Record a GCash refund only after sending the payout.</p>
                    <label class="block text-xs">Amount returned<input v-model="payoutAmount" type="number" min="0.01" step="0.01" class="w-full p-2 bg-obsidian-950 border border-ivory/20" /></label>
                    <label class="block text-xs">GCash payout reference<input v-model="payoutReference" maxlength="80" class="w-full p-2 bg-obsidian-950 border border-ivory/20" /></label>
                    <button type="button" :disabled="isProcessing || !paymentDecisionNote.trim() || !payoutReference.trim()" @click="paymentAction('refund')" class="border p-2 text-xs">Record completed refund</button>
                  </div>
                </section>
                <!-- Default Pending Controls -->
                <template v-if="!actionMode && activeBooking.status === 'pending_verification'">
                  <div>
                    <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/55 mb-1.5">
                      Assign Table
                    </label>
                    <LuxSelect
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

                  <p v-if="modalError" role="alert" :data-error="true" class="p-2.5 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-[11px]">
                    {{ modalError }}
                  </p>

                  <div class="grid grid-cols-2 gap-2">
                    <button
                      @click="handleAccept"
                      :disabled="isProcessing || !selectedTableId || Number(activeBooking.payment_summary?.credit || 0) < Number(activeBooking.total_amount)"
                      class="py-2.5 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-300 hover:border-brass-300 active:scale-[0.98] inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-all"
                    >
                      <Loader2 v-if="isProcessing" class="w-3.5 h-3.5 animate-spin" />
                      <Check v-else class="w-3.5 h-3.5" />
                      <span>Confirm table</span>
                    </button>

                    <button
                      @click="actionMode = 'reject'; modalError = ''; fieldErrors = {}"
                      :disabled="isProcessing"
                      class="py-2.5 border border-rose-500/45 text-rose-300 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:bg-rose-500/10 hover:border-rose-400/70 inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                    >
                      <Ban class="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    v-if="activeBooking.status === 'confirmed' || activeBooking.status === 'pending_verification'"
                    @click="actionMode = 'void'; modalError = ''; fieldErrors = {}"
                    :disabled="isProcessing"
                    class="w-full py-2 border border-rose-500/30 text-rose-300/80 font-sans text-[10px] uppercase tracking-[0.2em] hover:bg-rose-500/10 hover:text-rose-200 inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                  >
                    <RotateCcw class="w-3 h-3" />
                    <span>Void Reservation</span>
                  </button>
                </template>

                <div v-if="!actionMode && ['confirmed','seated'].includes(activeBooking.status)" class="flex flex-wrap gap-2">
                  <button v-if="activeBooking.status === 'confirmed'" :disabled="isProcessing" @click="serviceAction('seat')" class="border p-2 text-xs">Seat guests</button>
                  <button v-if="activeBooking.status === 'confirmed'" :disabled="isProcessing" @click="serviceAction('no_show')" class="border p-2 text-xs">Record no-show</button>
                  <button v-if="activeBooking.status === 'seated'" :disabled="isProcessing" @click="serviceAction('complete')" class="border p-2 text-xs">Complete service</button>
                </div>
                <!-- Default Active / Confirmed Controls -->
                <template v-if="!actionMode && ['confirmed','seated','completed'].includes(activeBooking.status)">
                  <button
                    @click="openReceipt(activeBooking)"
                    class="w-full py-2.5 border border-ivory/25 text-ivory/85 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:border-ivory/65 hover:text-ivory inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Receipt class="w-3.5 h-3.5" />
                    <span>Open Digital Receipt</span>
                  </button>

                  <button
                    type="button"
                    v-if="activeBooking.status === 'confirmed' || activeBooking.status === 'pending_verification'"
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
                  <div v-if="activePendingRequest" class="space-y-2.5 max-h-[260px] overflow-y-auto pr-0.5">
                    <div class="flex items-center justify-between gap-2">
                      <span class="inline-flex items-center gap-1.5 text-[10px] font-sans uppercase tracking-[0.2em] text-brass-300 font-semibold">
                        <Scale class="w-3.5 h-3.5" />
                        <span>{{ formatRequestType(activePendingRequest.request_type) }} Request</span>
                      </span>
                      <button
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
                      <div v-if="activePendingRequest.payment_reference_no" class="text-ivory/75">
                        Ref #: {{ activePendingRequest.payment_reference_no }}
                      </div>
                      <p class="text-ivory/80 font-sans leading-snug break-words">
                        "{{ activePendingRequest.reason }}"
                      </p>
                    </div>

                    <div v-if="activePendingRequest.request_type === 'appeal' || activePendingRequest.request_type === 'reschedule'">
                      <label class="block text-[10px] font-sans uppercase tracking-[0.2em] text-ivory/55 mb-1">
                        Assign Table
                      </label>
                      <LuxSelect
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

                    <div :data-error="Boolean(fieldErrors.admin_response)">
                      <input
                        v-model="requestResponseNote"
                        type="text"
                        @input="delete fieldErrors.admin_response"
                        :placeholder="activePendingRequest.request_type === 'refund'
                          ? 'Refund transfer ref / note (optional on approve)'
                          : 'Response note (required if declining)'"
                        class="w-full bg-obsidian-900 border px-2.5 py-1.5 text-base sm:text-xs text-ivory placeholder:text-ivory/35 focus:outline-none transition-colors"
                        :class="fieldErrors.admin_response ? 'border-rose-500' : 'border-ivory/20 focus:border-ivory/65'"
                      />
                      <p v-if="fieldErrors.admin_response" class="mt-1 text-[11px] text-rose-400">
                        {{ fieldErrors.admin_response }}
                      </p>
                    </div>

                    <p v-if="modalError" role="alert" :data-error="true" class="p-2 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-[11px]">
                      {{ modalError }}
                    </p>

                    <div class="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        @click="handleResolveRequest('approve')"
                        :disabled="isProcessing"
                        class="py-2 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] hover:bg-brass-300 hover:border-brass-300 inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-all"
                      >
                        <Loader2 v-if="isProcessing" class="w-3.5 h-3.5 animate-spin" />
                        <Check v-else class="w-3.5 h-3.5" />
                        <span>{{ activePendingRequest.request_type === 'refund' ? 'Approve refund request' : 'Approve' }}</span>
                      </button>

                      <button
                        type="button"
                        @click="handleResolveRequest('decline')"
                        :disabled="isProcessing"
                        class="py-2 border border-rose-500/45 text-rose-300 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] hover:bg-rose-500/10 hover:border-rose-400/70 inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                      >
                        <Ban class="w-3.5 h-3.5" />
                        <span>Decline</span>
                      </button>
                    </div>
                  </div>

                  <template v-else>
                    <div class="text-[10px] font-sans uppercase tracking-[0.2em] text-rose-300/85 text-center py-1">
                      Reservation Cancelled / Voided
                    </div>
                    <div
                      v-if="activeLatestRequest"
                      class="p-2.5 bg-obsidian-900 border border-ivory/10 text-[10px] font-mono text-ivory/70 space-y-0.5"
                    >
                      <div class="uppercase text-ivory/85">
                        {{ formatRequestType(activeLatestRequest.request_type) }} — {{ activeLatestRequest.status }}
                      </div>
                      <div v-if="activeLatestRequest.admin_response" class="text-ivory/60">
                        {{ activeLatestRequest.admin_response }}
                      </div>
                    </div>
                    <button
                      v-if="activeBooking.payments?.some(p => p.receipt_number)"
                      @click="openReceipt(activeBooking)"
                      class="w-full py-2.5 border border-ivory/25 text-ivory/85 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:border-ivory/65 hover:text-ivory inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Receipt class="w-3.5 h-3.5" />
                      <span>Open Digital Receipt</span>
                    </button>
                  </template>
                </template>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <ReceiptModal
      :is-open="isReceiptOpen"
      :receipt="activeReceipt"
      @close="isReceiptOpen = false"
    />

    <!-- In-Page Proof Lightbox -->
    <div
      v-if="zoomedProofUrl"
      class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-obsidian-950/90"
      @click="zoomedProofUrl = null"
    >
      <div class="relative w-fit max-w-[92vw] max-h-[90vh] bg-obsidian-900 border border-ivory/20 p-2.5 flex flex-col items-end" @click.stop>
        <button
          type="button"
          @click="zoomedProofUrl = null"
          class="mb-2 p-1 text-ivory/60 hover:text-ivory transition-colors"
          aria-label="Close preview"
        >
          <X class="w-4 h-4" />
        </button>
        <img :src="zoomedProofUrl" alt="Payment proof enlarged" class="block max-h-[82vh] w-auto max-w-full object-contain" />
      </div>
    </div>
  </div>
</template>
