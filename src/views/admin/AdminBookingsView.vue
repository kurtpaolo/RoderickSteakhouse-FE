<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { Loader2, X, Receipt, Check, Ban, ZoomIn, RotateCcw, CalendarX, FileImage, UtensilsCrossed } from 'lucide-vue-next'
import api from '../../composables/useApi'
import { useAuth } from '../../composables/useAuth'
import { useAdminData } from '../../composables/useAdminData'
import { scrollToFirstError } from '../../utils/formScroll'
import AdminHeader from '../../components/admin/AdminHeader.vue'
import ReceiptModal from '../../components/ui/ReceiptModal.vue'
import LuxSelect from '../../components/ui/LuxSelect.vue'

const router = useRouter()
const { logout } = useAuth()
const { reservations, tables, isLoading, loadError, loadOverview, tablesForReservation, clearAdminData } = useAdminData()

const statusFilter = ref('all')
const activeBooking = ref(null)
const selectedTableId = ref(null)
const actionMode = ref(null) // null | 'reject' | 'void'
const rejectReason = ref('Invalid payment screenshot.')
const voidReason = ref('Voided by management.')
const isProcessing = ref(false)
const modalError = ref('')
const fieldErrors = ref({})
const bannerMessage = ref('')

const isReceiptOpen = ref(false)
const activeReceipt = ref(null)
const zoomedProofUrl = ref(null)
const brokenProofs = ref({})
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
      router.replace('/admin/login')
    }
  }
})

const filteredBookings = computed(() => {
  if (statusFilter.value === 'all') return reservations.value
  return reservations.value.filter(b => b.status === statusFilter.value)
})

const openBookingModal = (booking) => {
  activeBooking.value = booking
  actionMode.value = null
  activePaymentIndex.value = 0
  rejectReason.value = 'Invalid payment screenshot.'
  voidReason.value = 'Voided by management.'
  modalError.value = ''
  fieldErrors.value = {}

  if (booking.dining_table_id) {
    selectedTableId.value = booking.dining_table_id
  } else {
    const firstMatch = tablesForReservation(booking)[0]
    selectedTableId.value = firstMatch ? firstMatch.id : null
  }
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
    bannerMessage.value = `Confirmed ${updated.reservation_code}.`
  } catch (err) {
    modalError.value = err?.response?.data?.message || 'Unable to confirm booking.'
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
    bannerMessage.value = `Voided ${updated.reservation_code}.`
  } catch (err) {
    modalError.value = err?.response?.data?.message || 'Unable to void reservation.'
    await scrollBookingModalError()
  } finally {
    isProcessing.value = false
  }
}

const openReceipt = (booking) => {
  activeReceipt.value = booking
  isReceiptOpen.value = true
}

const formatPreordersSummary = (booking) => {
  const items = booking.preordered_items || []
  if (!items.length) return 'Table only'
  if (items.length === 1) return `${items[0].quantity}x ${items[0].item_name}`
  return `${items[0].quantity}x ${items[0].item_name} +${items.length - 1} more`
}

const statusClass = (status) => {
  if (status === 'confirmed') return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
  if (status === 'cancelled') return 'bg-rose-500/20 text-rose-400 border-rose-500/30'
  return 'bg-amber-500/20 text-amber-300 border-amber-500/30'
}
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory flex flex-col">
    <AdminHeader />

    <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <!-- Top Filter Strip -->
      <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-brass-400/15">
        <h1 class="font-cinzel text-base sm:text-lg tracking-[0.18em] text-ivory uppercase">
          Bookings
        </h1>

        <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
          <button
            v-for="tab in [
              { id: 'all', label: 'All' },
              { id: 'pending_verification', label: 'Pending' },
              { id: 'confirmed', label: 'Confirmed' },
              { id: 'cancelled', label: 'Cancelled' }
            ]"
            :key="tab.id"
            @click="statusFilter = tab.id"
            class="px-3 py-1.5 rounded border transition-colors"
            :class="statusFilter === tab.id
              ? 'bg-brass-400 text-obsidian-950 border-brass-400 font-bold'
              : 'bg-espresso-900 border-brass-400/20 text-ivory-muted hover:text-ivory'"
          >
            {{ tab.label }}
          </button>
        </div>
      </div>

      <div v-if="statusFilter === 'cancelled'" class="text-[11px] font-mono text-ivory-muted/75">
        Cancelled bookings past 30 days of their reserved date are automatically hard-deleted.
      </div>
      <div v-if="loadError" class="p-3 rounded-lg bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs">
        {{ loadError }}
      </div>
      <div v-if="bannerMessage" class="p-3 rounded-lg bg-emerald-950/60 border border-emerald-500/50 text-emerald-200 text-xs flex items-center justify-between">
        <span>{{ bannerMessage }}</span>
        <button @click="bannerMessage = ''" class="text-emerald-300 hover:text-white"><X class="w-4 h-4" /></button>
      </div>

      <!-- Loading Skeleton -->
      <div v-if="isLoading" class="border border-brass-400/20 rounded-lg bg-espresso-900 overflow-hidden animate-pulse">
        <div v-for="n in 5" :key="n" class="p-4 border-b border-brass-400/10 flex items-center justify-between gap-4">
          <div class="h-4 bg-obsidian-800 rounded w-1/4"></div>
          <div class="h-4 bg-obsidian-800 rounded w-1/4"></div>
          <div class="h-4 bg-obsidian-800 rounded w-1/6"></div>
          <div class="h-7 bg-obsidian-800 rounded w-20"></div>
        </div>
      </div>

      <!-- Empty State -->
      <div v-else-if="filteredBookings.length === 0" class="py-14 px-4 flex flex-col items-center justify-center gap-2.5 text-center text-xs text-ivory-muted bg-espresso-900 border border-brass-400/20 rounded-lg">
        <CalendarX class="w-8 h-8 text-brass-400/55" />
        <span>No bookings found.</span>
      </div>

      <!-- Clean Bookings Table -->
      <div v-else class="overflow-x-auto border border-brass-400/25 rounded-lg bg-espresso-900">
        <table class="w-full text-left text-xs">
          <thead class="bg-obsidian-950 text-brass-400 font-mono uppercase text-[10px] tracking-wider">
            <tr>
              <th class="p-3.5">Guest</th>
              <th class="p-3.5">Zone &amp; Schedule</th>
              <th class="p-3.5">Pre-Orders</th>
              <th class="p-3.5">Payment</th>
              <th class="p-3.5">Status</th>
              <th class="p-3.5 text-right">Details</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-brass-400/10 text-xs">
            <tr v-for="b in filteredBookings" :key="b.id" class="hover:bg-brass-400/5">
              <td class="p-3.5">
                <div class="font-semibold text-ivory">{{ b.customer?.name || 'Guest' }}</div>
                <div class="text-[11px] font-mono text-ivory-muted">{{ b.guest_count }} Guests</div>
              </td>
              <td class="p-3.5">
                <div class="text-ivory">{{ b.dining_area }}</div>
                <div class="text-[11px] font-mono text-ivory-muted">{{ b.reservation_date }} • {{ b.time_slot }}</div>
              </td>
              <td class="p-3.5 text-[11px]">
                <span :class="b.preordered_items?.length ? 'text-ivory' : 'text-ivory-muted italic'">
                  {{ formatPreordersSummary(b) }}
                </span>
              </td>
              <td class="p-3.5 font-mono text-[11px]">
                <div class="text-brass-300 font-semibold">₱{{ Number(b.total_amount).toLocaleString() }}</div>
                <div v-if="b.payments?.[0]" class="text-[10px] text-ivory-muted uppercase">
                  {{ b.payments[0].payment_method }}
                </div>
              </td>
              <td class="p-3.5">
                <span class="inline-block px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase border" :class="statusClass(b.status)">
                  {{ b.status }}
                </span>
                <div v-if="b.status === 'confirmed'" class="text-[10px] font-mono text-brass-300 mt-1">
                  Table {{ b.assigned_table }}
                </div>
              </td>
              <td class="p-3.5 text-right">
                <button
                  @click="openBookingModal(b)"
                  class="px-3 py-1.5 rounded border border-brass-400/40 text-brass-300 text-[11px] font-semibold uppercase tracking-wider hover:bg-brass-400/10 whitespace-nowrap"
                >
                  View Details
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </main>

    <!-- Wide 3-Column No-Scroll Booking Detail Modal -->
    <div
      v-if="activeBooking"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/85"
      @click.self="closeModal"
    >
      <div ref="bookingModalRef" class="w-full max-w-5xl bg-espresso-900 border border-brass-400/40 rounded-xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div class="h-1 w-full bg-gradient-to-r from-brass-400/20 via-brass-400 to-brass-400/20 flex-shrink-0"></div>

        <!-- Modal Header -->
        <div class="px-6 py-3.5 border-b border-brass-400/20 flex items-center justify-between gap-3 flex-shrink-0">
          <div class="flex items-center gap-3">
            <span class="font-mono text-sm font-bold text-brass-400">{{ activeBooking.reservation_code }}</span>
            <span class="px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase border" :class="statusClass(activeBooking.status)">
              {{ activeBooking.status }}
            </span>
          </div>
          <button @click="closeModal" class="text-ivory-muted hover:text-ivory p-1"><X class="w-4 h-4" /></button>
        </div>

        <div class="p-5 overflow-y-auto lg:overflow-visible">
          <!-- 3-Column Wide Grid matching 1+7 | 2,3,4 | 5,6 Layout -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs lg:h-[520px]">
            <!-- Column 1 (Boxes 1 & 7): Payment Proof Frame + Proof Meta Footer -->
            <div class="lg:col-span-4 rounded-lg bg-obsidian-950 border border-brass-400/20 p-3 flex flex-col gap-2.5 min-h-[340px] lg:min-h-0">
              <!-- Multi-payment switcher (only when >1 payment) -->
              <div v-if="(activeBooking.payments?.length || 0) > 1" class="flex items-center justify-between gap-2 flex-shrink-0">
                <span class="text-[10px] font-mono uppercase tracking-wider text-brass-400">Payment Proof</span>
                <div class="flex items-center gap-1 font-mono text-[10px]">
                  <button
                    v-for="(p, idx) in activeBooking.payments"
                    :key="p.id"
                    type="button"
                    @click="activePaymentIndex = idx"
                    class="px-2 py-0.5 rounded border transition-colors"
                    :class="activePaymentIndex === idx
                      ? 'bg-brass-400 text-obsidian-950 border-brass-400 font-bold'
                      : 'bg-espresso-900 border-brass-400/25 text-ivory-muted hover:text-ivory'"
                  >
                    #{{ idx + 1 }}
                  </button>
                </div>
              </div>

              <!-- Box 1: Tall Payment Proof Viewport -->
              <div class="flex-1 min-h-[240px] rounded-lg border border-brass-400/20 bg-obsidian-900 overflow-hidden flex items-center justify-center relative">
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
                    <span class="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded bg-obsidian-950/90 border border-brass-400/35 text-[10px] font-mono text-brass-300 inline-flex items-center gap-1 opacity-90 group-hover:opacity-100">
                      <ZoomIn class="w-3 h-3" />
                      <span>Expand</span>
                    </span>
                  </button>
                  <div v-else class="flex flex-col items-center justify-center gap-2 px-4 text-center">
                    <FileImage class="w-7 h-7 text-brass-400/55" />
                    <span class="text-[11px] text-ivory-muted/75 italic">Proof preview unavailable</span>
                  </div>
                </template>
                <div v-else class="flex flex-col items-center justify-center gap-2 px-4 text-center">
                  <FileImage class="w-7 h-7 text-brass-400/55" />
                  <span class="text-[11px] text-ivory-muted/75 italic">No payment proof attached</span>
                </div>
              </div>

              <!-- Box 7: Compact Payment Method / Ref / Receipt Footer -->
              <div class="rounded-lg bg-espresso-900/70 border border-brass-400/15 px-3 py-2.5 font-mono text-[11px] space-y-1 flex-shrink-0">
                <div class="flex items-center justify-between gap-2">
                  <span class="uppercase font-semibold text-ivory">
                    {{ activePayment?.payment_method || 'No payment' }}
                  </span>
                  <span class="text-ivory-muted truncate">
                    {{ activePayment?.payment_reference_no || 'No ref #' }}
                  </span>
                </div>
                <div class="flex items-center justify-between gap-2 text-[10px]">
                  <span class="text-brass-400 truncate">
                    {{ activePayment?.receipt_number ? `Receipt: ${activePayment.receipt_number}` : 'Receipt pending' }}
                  </span>
                  <span v-if="activePayment?.status" class="uppercase text-ivory-muted">
                    {{ activePayment.status }}
                  </span>
                </div>
                <div v-if="activePayment?.admin_notes" class="text-[10px] text-amber-300 truncate" :title="activePayment.admin_notes">
                  Note: {{ activePayment.admin_notes }}
                </div>
              </div>
            </div>

            <!-- Column 2 (Boxes 2, 3, 4): Guest | Zone & Schedule | Payment Summary -->
            <div class="lg:col-span-4 flex flex-col gap-3 min-h-0">
              <!-- Box 2: Guest -->
              <div class="p-3.5 rounded-lg bg-obsidian-950 border border-brass-400/20 space-y-1">
                <div class="text-[10px] font-mono uppercase tracking-wider text-brass-400">Guest</div>
                <div class="font-semibold text-ivory text-sm truncate">{{ activeBooking.customer?.name || 'Guest' }}</div>
                <div class="font-mono text-[11px] text-ivory-muted">
                  {{ activeBooking.guest_count }} Guests • {{ activeBooking.customer?.phone || 'No phone' }}
                </div>
                <div class="font-mono text-[11px] text-ivory-muted truncate">{{ activeBooking.customer?.email }}</div>
              </div>

              <!-- Box 3: Zone & Schedule -->
              <div class="p-3.5 rounded-lg bg-obsidian-950 border border-brass-400/20 space-y-1">
                <div class="text-[10px] font-mono uppercase tracking-wider text-brass-400">Zone &amp; Schedule</div>
                <div class="font-semibold text-ivory truncate">{{ activeBooking.dining_area }}</div>
                <div class="font-mono text-[11px] text-ivory-muted">{{ activeBooking.reservation_date }} @ {{ activeBooking.time_slot }}</div>
                <div class="font-mono text-[11px] text-brass-300 pt-0.5">
                  Table: <span class="font-bold">{{ activeBooking.assigned_table }}</span>
                </div>
                <div v-if="activeBooking.special_requests" class="text-[11px] text-amber-300 pt-1 leading-relaxed break-words whitespace-pre-wrap">
                  Note: {{ activeBooking.special_requests }}
                </div>
              </div>

              <!-- Box 4: Payment Summary -->
              <div class="flex-1 p-3.5 rounded-lg bg-obsidian-950 border border-brass-400/20 flex flex-col justify-between gap-2">
                <div class="text-[10px] font-mono uppercase tracking-wider text-brass-400">Payment Summary</div>
                <div class="space-y-1.5 font-mono text-[11px]">
                  <div class="flex justify-between text-ivory-muted">
                    <span>Table Deposit</span>
                    <span>₱{{ Number(activeBooking.table_deposit_amount || 0).toLocaleString() }}</span>
                  </div>
                  <div class="flex justify-between text-ivory-muted">
                    <span>Pre-Order Total</span>
                    <span>₱{{ Number(activeBooking.meal_deposit_amount || 0).toLocaleString() }}</span>
                  </div>
                  <div class="flex justify-between text-brass-300 font-bold text-xs pt-2 border-t border-brass-400/15">
                    <span>Total Paid</span>
                    <span>₱{{ Number(activeBooking.total_amount).toLocaleString() }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Column 3 (Boxes 5 & 6): Pre-Ordered Items | Decision & Void Actions -->
            <div class="lg:col-span-4 flex flex-col gap-3 min-h-0">
              <!-- Box 5: Pre-Ordered Items -->
              <div class="flex-1 min-h-[160px] p-3.5 rounded-lg bg-obsidian-950 border border-brass-400/20 flex flex-col gap-2 overflow-hidden">
                <div class="flex items-center justify-between gap-2 flex-shrink-0">
                  <span class="text-[10px] font-mono uppercase tracking-wider text-brass-400">Pre-Ordered Items</span>
                  <span v-if="activeBooking.preordered_items?.length" class="text-[10px] font-mono text-ivory-muted">
                    {{ activeBooking.preordered_items.length }} {{ activeBooking.preordered_items.length === 1 ? 'item' : 'items' }}
                  </span>
                </div>

                <div v-if="activeBooking.preordered_items?.length" class="flex-1 overflow-y-auto pr-1 space-y-2.5">
                  <div
                    v-for="meal in activeBooking.preordered_items"
                    :key="meal.id"
                    class="text-[11px] pb-2 border-b border-brass-400/10 last:border-b-0 last:pb-0"
                  >
                    <div class="flex justify-between gap-2 text-ivory">
                      <span class="truncate"><strong class="text-brass-400 font-mono">{{ meal.quantity }}x</strong> {{ meal.item_name }}</span>
                      <span class="font-mono text-brass-300 flex-shrink-0">₱{{ Number(meal.subtotal).toLocaleString() }}</span>
                    </div>
                    <div v-if="meal.cooking_preference || meal.special_instructions" class="text-[10px] text-emerald-400 font-mono truncate mt-0.5">
                      {{ [meal.cooking_preference, meal.special_instructions].filter(Boolean).join(' • ') }}
                    </div>
                  </div>
                </div>
                <div v-else class="flex-1 flex flex-col items-center justify-center gap-2 text-center">
                  <UtensilsCrossed class="w-7 h-7 text-brass-400/55" />
                  <span class="text-[11px] text-ivory-muted italic">Table reservation only</span>
                </div>
              </div>

              <!-- Box 6: Decision & Actions -->
              <div class="p-3.5 rounded-lg bg-obsidian-950 border border-brass-400/25 space-y-2.5 flex-shrink-0">
                <!-- Inline Reject Reason Confirmation -->
                <div v-if="actionMode === 'reject'" class="space-y-2.5">
                  <div :data-error="Boolean(fieldErrors.reason)">
                    <label class="block text-[10px] font-mono uppercase tracking-wider text-rose-300 mb-1">Rejection Reason</label>
                    <textarea
                      v-model="rejectReason"
                      rows="2"
                      @input="delete fieldErrors.reason"
                      class="w-full bg-espresso-900 border rounded px-2.5 py-1.5 text-base sm:text-xs text-ivory focus:outline-none"
                      :class="fieldErrors.reason ? 'border-rose-500' : 'border-rose-500/40'"
                    ></textarea>
                    <p v-if="fieldErrors.reason" class="mt-1 text-[11px] text-rose-400">
                      {{ fieldErrors.reason }}
                    </p>
                  </div>
                  <p v-if="modalError" role="alert" :data-error="true" class="p-2 rounded bg-rose-950/60 border border-rose-500/50 text-rose-200 text-[11px]">
                    {{ modalError }}
                  </p>
                  <div class="flex justify-end gap-2">
                    <button @click="actionMode = null; modalError = ''; fieldErrors = {}" :disabled="isProcessing" class="px-3 py-1.5 text-xs text-ivory-muted hover:text-ivory">
                      Back
                    </button>
                    <button
                      @click="handleConfirmReject"
                      :disabled="isProcessing"
                      class="px-4 py-1.5 rounded bg-rose-600 text-white text-xs font-bold uppercase hover:bg-rose-500 inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Loader2 v-if="isProcessing" class="w-3.5 h-3.5 animate-spin" />
                      <span>Confirm Reject</span>
                    </button>
                  </div>
                </div>

                <!-- Inline Void Reservation Confirmation -->
                <div v-else-if="actionMode === 'void'" class="space-y-2.5">
                  <div>
                    <label class="block text-[10px] font-mono uppercase tracking-wider text-rose-300 mb-1">Void Reason</label>
                    <input
                      v-model="voidReason"
                      type="text"
                      placeholder="e.g. Guest requested cancellation"
                      class="w-full bg-espresso-900 border border-rose-500/40 rounded px-2.5 py-1.5 text-base sm:text-xs text-ivory focus:outline-none focus:border-rose-400"
                    />
                  </div>
                  <p v-if="modalError" role="alert" :data-error="true" class="p-2 rounded bg-rose-950/60 border border-rose-500/50 text-rose-200 text-[11px]">
                    {{ modalError }}
                  </p>
                  <div class="flex justify-end gap-2">
                    <button @click="actionMode = null; modalError = ''" :disabled="isProcessing" class="px-3 py-1.5 text-xs text-ivory-muted hover:text-ivory">
                      Back
                    </button>
                    <button
                      @click="handleConfirmVoid"
                      :disabled="isProcessing"
                      class="px-4 py-1.5 rounded bg-rose-600 text-white text-xs font-bold uppercase hover:bg-rose-500 inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Loader2 v-if="isProcessing" class="w-3.5 h-3.5 animate-spin" />
                      <span>Confirm Void</span>
                    </button>
                  </div>
                </div>

                <!-- Default Pending Controls -->
                <template v-else-if="activeBooking.status === 'pending_verification'">
                  <div>
                    <label class="block text-[10px] font-mono uppercase tracking-wider text-brass-400 mb-1">
                      Assign Table
                    </label>
                    <LuxSelect
                      v-model="selectedTableId"
                      :options="tablesForReservation(activeBooking).map(t => ({
                        value: t.id,
                        label: `${t.table_number} (${t.min_capacity}-${t.max_capacity} guests)`
                      }))"
                      :disabled="isProcessing"
                      :error="Boolean(fieldErrors.dining_table_id)"
                      empty-text="No free tables for this slot"
                      mono
                      trigger-class="bg-espresso-900"
                      @change="delete fieldErrors.dining_table_id"
                    />
                    <p v-if="fieldErrors.dining_table_id" class="mt-1 text-[11px] text-rose-400">
                      {{ fieldErrors.dining_table_id }}
                    </p>
                  </div>

                  <p v-if="modalError" role="alert" :data-error="true" class="p-2 rounded bg-rose-950/60 border border-rose-500/50 text-rose-200 text-[11px]">
                    {{ modalError }}
                  </p>

                  <div class="grid grid-cols-2 gap-2">
                    <button
                      @click="handleAccept"
                      :disabled="isProcessing"
                      class="py-2 rounded bg-brass-400 text-obsidian-950 text-xs font-bold uppercase tracking-wider hover:bg-brass-300 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <Loader2 v-if="isProcessing" class="w-3.5 h-3.5 animate-spin" />
                      <Check v-else class="w-3.5 h-3.5" />
                      <span>Accept</span>
                    </button>

                    <button
                      @click="actionMode = 'reject'; modalError = ''; fieldErrors = {}"
                      :disabled="isProcessing"
                      class="py-2 rounded border border-rose-500/50 text-rose-300 text-xs font-bold uppercase tracking-wider hover:bg-rose-500/10 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <Ban class="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    @click="actionMode = 'void'; modalError = ''; fieldErrors = {}"
                    :disabled="isProcessing"
                    class="w-full py-1.5 rounded border border-rose-500/30 text-rose-300/85 text-[11px] font-mono uppercase tracking-wider hover:bg-rose-500/10 hover:text-rose-200 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <RotateCcw class="w-3 h-3" />
                    <span>Void Reservation</span>
                  </button>
                </template>

                <!-- Default Active / Confirmed Controls -->
                <template v-else-if="activeBooking.status !== 'cancelled'">
                  <button
                    @click="openReceipt(activeBooking)"
                    class="w-full py-2 rounded border border-brass-400/40 text-brass-300 text-xs font-semibold uppercase tracking-wider hover:bg-brass-400/10 inline-flex items-center justify-center gap-1.5"
                  >
                    <Receipt class="w-3.5 h-3.5" />
                    <span>Open Digital Receipt</span>
                  </button>

                  <button
                    type="button"
                    @click="actionMode = 'void'; modalError = ''; fieldErrors = {}"
                    :disabled="isProcessing"
                    class="w-full py-2 rounded border border-rose-500/50 text-rose-300 text-xs font-semibold uppercase tracking-wider hover:bg-rose-500/10 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <RotateCcw class="w-3.5 h-3.5" />
                    <span>Void Reservation</span>
                  </button>
                </template>

                <!-- Already Voided / Cancelled State -->
                <template v-else>
                  <div class="text-[11px] font-mono text-rose-300/90 text-center py-1">
                    Reservation Cancelled / Voided
                  </div>
                  <button
                    v-if="activeBooking.payments?.some(p => p.receipt_number)"
                    @click="openReceipt(activeBooking)"
                    class="w-full py-2 rounded border border-brass-400/40 text-brass-300 text-xs font-semibold uppercase tracking-wider hover:bg-brass-400/10 inline-flex items-center justify-center gap-1.5"
                  >
                    <Receipt class="w-3.5 h-3.5" />
                    <span>Open Digital Receipt</span>
                  </button>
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
      <div class="relative w-fit max-w-[92vw] max-h-[90vh] bg-espresso-900 border border-brass-400/40 rounded-xl p-2.5 flex flex-col items-end" @click.stop>
        <button
          type="button"
          @click="zoomedProofUrl = null"
          class="mb-1.5 p-1 rounded text-ivory-muted hover:text-ivory"
          aria-label="Close preview"
        >
          <X class="w-4 h-4" />
        </button>
        <img :src="zoomedProofUrl" alt="Payment proof enlarged" class="block max-h-[82vh] w-auto max-w-full object-contain rounded" />
      </div>
    </div>
  </div>
</template>
