<script setup>
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import api from '../../composables/useApi'
import { resolveSeatingPhase } from '../../utils/seatingPhase'
import { X } from 'lucide-vue-next'
import SkeletonBlock from './SkeletonBlock.vue'

const props = defineProps({
  booking: { type: Object, required: true },
})
const emit = defineEmits(['close', 'loading'])

const receipt = ref(props.booking)
const isLoading = ref(true)
const loadError = ref('')
const controller = new AbortController()

const loadReceipt = async () => {
  isLoading.value = true
  emit('loading', true)
  loadError.value = ''
  try {
    const response = await api.get('/reservations/' + props.booking.reservation_code, { signal: controller.signal })
    if (!response.data?.data?.reservation_code) throw new Error('Missing receipt')
    receipt.value = response.data.data
  } catch {
    if (!controller.signal.aborted) loadError.value = 'Unable to load this receipt. Please try again.'
  } finally {
    if (!controller.signal.aborted) {
      isLoading.value = false
      emit('loading', false)
    }
  }
}

onMounted(loadReceipt)
onBeforeUnmount(() => controller.abort())

const showAllItems = ref(false)
const RECEIPT_PREVIEW_LIMIT = 4

const latestPayment = computed(() => {
  const list = [...(receipt.value?.payments || [])].sort((a, b) => b.id - a.id)
  return list.find(p => p.receipt_number) || list[0] || null
})

const issuedDateDisplay = computed(() => {
  const raw = latestPayment.value?.verified_at || receipt.value?.created_at
  if (!raw) return 'Pending'
  return new Date(raw).toLocaleString()
})

const isVoided = computed(() => receipt.value?.status === 'cancelled')
const isCompleted = computed(() => resolveSeatingPhase(receipt.value) === 'completed')

const handlePrint = () => {
  window.print()
}
</script>

<template>
  <div role="dialog" aria-modal="true" aria-label="Restaurant digital receipt" class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-obsidian-950/85 backdrop-blur-sm" @click="emit('close')">
    <div v-if="loadError" @click.stop class="lux-modal-panel w-full max-w-sm bg-obsidian-900 border border-ivory/20 p-5 shadow-2xl">
      <p role="alert" class="text-sm text-rose-200">{{ loadError }}</p>
      <button type="button" @click="loadReceipt" class="lux-btn mt-4 mr-3 border border-ivory/30 px-3 py-2 text-xs uppercase tracking-wider hover:border-ivory/70">Try again</button>
      <button type="button" @click="emit('close')" class="lux-btn mt-4 border border-ivory/20 px-3 py-2 text-xs uppercase tracking-wider hover:border-ivory/60">Close</button>
    </div>
    <div
      v-else
      class="lux-modal-panel receipt-paper relative w-full max-w-lg bg-ivory text-obsidian-950 shadow-2xl p-4 sm:p-7 border border-obsidian-950/20 overflow-hidden max-h-[90dvh] overflow-y-auto overscroll-contain"
      @click.stop
    >
      <div class="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-brass-600 via-brass-400 to-brass-600"></div>

      <div class="flex flex-wrap items-center justify-between gap-2 pb-3 pt-1 border-b border-obsidian-950/10 no-print">
        <span class="text-[10px] font-mono uppercase tracking-widest text-obsidian-950/60 font-semibold">
          {{ isLoading ? 'Preparing Receipt...' : (latestPayment?.receipt_number ? 'Official Digital Receipt' : 'Booking Summary') }}
        </span>
        <div class="flex items-center gap-2 ml-auto">
          <button
            :disabled="isLoading"
            @click="handlePrint"
            class="lux-btn px-3 py-1.5 rounded-none bg-obsidian-950 text-ivory text-xs font-semibold hover:bg-obsidian-800 flex items-center gap-1 disabled:opacity-45"
          >
            Print Slip
          </button>
          <button
            aria-label="Close"
            @click="emit('close')"
            class="p-1.5 text-obsidian-950/60 hover:text-obsidian-950 text-base leading-none transition-colors"
          >
            ✕
          </button>
        </div>
      </div>

      <!-- Warm paper structural receipt skeleton -->
      <div v-if="isLoading" role="status" aria-label="Loading booking document" class="pt-5 space-y-5">
        <div class="flex flex-col items-center space-y-2">
          <SkeletonBlock tone="paper" class="h-5 w-52" />
          <SkeletonBlock tone="paper" class="h-2.5 w-40" />
          <SkeletonBlock tone="paper" class="h-2.5 w-32" />
        </div>

        <div class="border-t border-b border-dashed border-obsidian-950/15 py-3 space-y-2.5">
          <div v-for="n in 4" :key="`meta-${n}`" class="flex items-center justify-between gap-4">
            <SkeletonBlock tone="paper" class="h-3 w-28" />
            <SkeletonBlock tone="paper" class="h-3" :class="n % 2 === 0 ? 'w-32' : 'w-40'" />
          </div>
        </div>

        <div class="space-y-2">
          <SkeletonBlock tone="paper" class="h-2.5 w-28" />
          <div class="p-3 bg-obsidian-950/[0.035] rounded border border-obsidian-950/10 space-y-2.5">
            <div v-for="n in 4" :key="`sum-${n}`" class="flex items-center justify-between gap-4">
              <SkeletonBlock tone="paper" class="h-3 w-24" />
              <SkeletonBlock tone="paper" class="h-3" :class="n === 2 ? 'w-36' : 'w-24'" />
            </div>
          </div>
        </div>

        <div class="space-y-2.5 pt-2 border-t border-obsidian-950/10">
          <div class="flex items-center justify-between">
            <SkeletonBlock tone="paper" class="h-3 w-36" />
            <SkeletonBlock tone="paper" class="h-3 w-16" />
          </div>
          <div class="flex items-center justify-between">
            <SkeletonBlock tone="paper" class="h-3 w-32" />
            <SkeletonBlock tone="paper" class="h-3 w-20" />
          </div>
          <div class="flex items-center justify-between pt-2.5 border-t border-dashed border-obsidian-950/15">
            <SkeletonBlock tone="paper" class="h-4 w-28" />
            <SkeletonBlock tone="paper" class="h-5 w-24" />
          </div>
        </div>

        <div class="flex flex-col items-center space-y-1.5 pt-1">
          <SkeletonBlock tone="paper" class="h-2.5 w-44" />
          <SkeletonBlock tone="paper" class="h-2.5 w-56" />
        </div>
      </div>

      <div v-else class="pt-4 space-y-4">
        <div class="text-center space-y-0.5">
          <h2 class="font-cinzel text-xl font-bold tracking-widest text-obsidian-950">
            RODERICK STEAK HOUSE
          </h2>
          <p class="text-[10px] uppercase tracking-[0.25em] text-brass-700 font-semibold">
            Prime Dry-Aged Beef &amp; Cellar Reserve
          </p>
          <p class="text-[10px] text-obsidian-950/70">
            Barangay Zapote, Biñan, Laguna
          </p>
        </div>

        <div class="border-t border-b border-dashed border-obsidian-950/20 py-2.5 space-y-1.5 text-xs font-mono">
          <div v-if="latestPayment?.receipt_number" class="flex flex-wrap justify-between gap-x-3">
            <span class="text-obsidian-950/70">Receipt Number:</span>
            <span class="font-bold text-obsidian-950">{{ latestPayment.receipt_number }}</span>
          </div>
          <div v-if="latestPayment?.payment_reference_no" class="flex flex-wrap justify-between gap-x-3">
            <span class="text-obsidian-950/70">Payment Reference:</span>
            <span class="font-bold text-obsidian-950">{{ latestPayment.payment_reference_no }}</span>
          </div>
          <div class="flex justify-between gap-x-3">
            <span class="text-obsidian-950/70">Reservation Code:</span>
            <span class="font-bold text-obsidian-950">{{ receipt.reservation_code }}</span>
          </div>
          <div class="flex justify-between gap-x-3">
            <span class="text-obsidian-950/70">Issued:</span>
            <span>{{ issuedDateDisplay }}</span>
          </div>
          <div class="flex justify-between gap-x-3">
            <span class="text-obsidian-950/70">Attending Guest:</span>
            <span class="font-semibold text-right">{{ receipt.attendee_name || receipt.customer?.name || 'Guest' }}</span>
          </div>
          <div v-if="receipt.customer?.name && receipt.attendee_name && receipt.customer.name !== receipt.attendee_name" class="flex justify-between gap-x-3">
            <span class="text-obsidian-950/70">Booked By:</span>
            <span class="text-right">{{ receipt.customer.name }}</span>
          </div>
        </div>

        <div class="space-y-1.5 text-xs">
          <span class="text-[10px] uppercase font-bold tracking-wider text-brass-700">Booking Summary</span>
          <div class="p-3 bg-obsidian-950/5 rounded border border-obsidian-950/10 space-y-1 font-mono text-[11px]">
            <div class="flex justify-between">
              <span>Dining Zone:</span>
              <span class="font-bold">{{ receipt.dining_area }}</span>
            </div>
            <div class="flex justify-between">
              <span>Date &amp; Time:</span>
              <span>{{ receipt.reservation_date }} ({{ receipt.time_slot }})</span>
            </div>
            <div class="flex justify-between">
              <span>Party Size:</span>
              <span>{{ receipt.guest_count }} {{ receipt.guest_count === 1 ? 'Guest' : 'Guests' }}</span>
            </div>
            <div class="flex justify-between">
              <span>Assigned Table:</span>
              <span class="font-bold text-brass-800">{{ receipt.assigned_table }}</span>
            </div>
            <div v-if="receipt.special_requests" class="pt-1.5 mt-1 border-t border-obsidian-950/10 text-[10px] text-obsidian-950/80 break-words whitespace-pre-wrap">
              <span class="font-bold">Requests / Notes:</span> {{ receipt.special_requests }}
            </div>
          </div>
        </div>

        <div v-if="receipt.preordered_items?.length" class="space-y-1.5 text-xs">
          <div class="flex items-center justify-between">
            <span class="text-[10px] uppercase font-bold tracking-wider text-brass-700">Pre-Ordered Cuts &amp; Cellar</span>
            <span class="text-[10px] font-mono text-obsidian-950/60">{{ receipt.preordered_items.length }} {{ receipt.preordered_items.length === 1 ? 'item' : 'items' }}</span>
          </div>
          <div class="p-3 bg-obsidian-950/5 rounded border border-obsidian-950/10 space-y-1.5 font-mono text-[11px]">
            <div
              v-for="item in receipt.preordered_items.slice(0, RECEIPT_PREVIEW_LIMIT)"
              :key="item.id"
              class="flex justify-between gap-2"
            >
              <span class="truncate">{{ item.quantity }}x {{ item.item_name }} <em v-if="item.cooking_preference">({{ item.cooking_preference }})</em></span>
              <span class="flex-shrink-0">₱{{ Number(item.subtotal).toLocaleString() }}</span>
            </div>
            <div
              v-for="item in receipt.preordered_items.slice(RECEIPT_PREVIEW_LIMIT)"
              :key="`print-${item.id}`"
              class="hidden print:flex justify-between gap-2"
            >
              <span class="truncate">{{ item.quantity }}x {{ item.item_name }} <em v-if="item.cooking_preference">({{ item.cooking_preference }})</em></span>
              <span class="flex-shrink-0">₱{{ Number(item.subtotal).toLocaleString() }}</span>
            </div>
            <button
              v-if="receipt.preordered_items.length > RECEIPT_PREVIEW_LIMIT"
              type="button"
              @click="showAllItems = true"
              class="no-print lux-btn w-full mt-1 py-1.5 rounded border border-obsidian-950/20 text-obsidian-950/80 text-[10px] font-mono uppercase tracking-wider hover:bg-obsidian-950/10"
            >
              View All ({{ receipt.preordered_items.length }} Items)
            </button>
          </div>
        </div>

        <div class="space-y-1.5 pt-2 border-t border-obsidian-950/15">
          <div class="flex justify-between text-xs">
            <span class="text-obsidian-950/80">Table Reservation Charge:</span>
            <span class="font-mono font-bold tabular-nums">₱{{ Number(receipt.table_deposit_amount || 0).toLocaleString() }}</span>
          </div>
          <div v-if="Number(receipt.meal_deposit_amount) > 0" class="flex justify-between text-xs">
            <span class="text-obsidian-950/80">Food Pre-Order Charge:</span>
            <span class="font-mono font-bold tabular-nums">₱{{ Number(receipt.meal_deposit_amount).toLocaleString() }}</span>
          </div>
          <div v-if="latestPayment" class="flex justify-between text-xs text-obsidian-950/60 font-mono">
            <span>Payment Method:</span>
            <span class="uppercase">{{ latestPayment.payment_method }} (Demo Gateway)</span>
          </div>
          <div v-if="latestPayment" class="flex justify-between text-xs text-obsidian-950/60 font-mono">
            <span>Payment Status:</span>
            <span class="uppercase font-semibold">{{ latestPayment.status === 'refunded' ? 'Refunded (Voided)' : 'Paid' }}</span>
          </div>

          <div class="flex justify-between text-sm font-bold pt-2 border-t border-dashed border-obsidian-950/20 text-obsidian-950">
            <span>TOTAL AMOUNT:</span>
            <span class="font-mono text-base text-brass-800 tabular-nums">₱{{ Number(receipt.total_amount || 0).toLocaleString() }}</span>
          </div>
        </div>

        <div v-if="isVoided" class="p-2.5 bg-rose-950/10 border border-rose-700/30 text-xs text-rose-900 space-y-0.5">
          <p class="font-bold uppercase tracking-wider text-[10px]">Reservation Voided by Management</p>
          <p v-if="receipt.decision_note">{{ receipt.decision_note }}</p>
        </div>

        <div class="text-center pt-1 text-[10px] text-obsidian-950/55 space-y-0.5">
          <p class="font-semibold text-obsidian-950/75">
            {{ isVoided ? 'Voided Reservation' : isCompleted ? 'Completed Reservation' : 'Confirmed Reservation · Non-Refundable' }}
          </p>
          <p>Present your reservation code and attending guest name upon arrival.</p>
        </div>
      </div>
    </div>

    <!-- All Pre-Ordered Items Modal -->
    <Transition name="lux-modal">
      <div
        v-if="showAllItems && receipt.preordered_items?.length"
        class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-obsidian-950/90 backdrop-blur-sm no-print"
        @click.stop="showAllItems = false"
      >
        <div class="lux-modal-panel w-full max-w-md bg-ivory text-obsidian-950 border border-brass-400 rounded-none shadow-2xl overflow-hidden max-h-[85vh] flex flex-col" @click.stop>
        <div class="px-5 py-3.5 border-b border-obsidian-950/15 flex items-center justify-between">
          <div>
            <div class="text-[10px] font-mono uppercase tracking-wider text-brass-700">{{ receipt.reservation_code }}</div>
            <h3 class="font-serif text-base font-bold text-obsidian-950">All Pre-Ordered Items ({{ receipt.preordered_items.length }})</h3>
          </div>
          <button type="button" @click="showAllItems = false" class="p-1 text-obsidian-950/60 hover:text-obsidian-950">
            <X class="w-4 h-4" />
          </button>
        </div>
        <div class="p-5 overflow-y-auto space-y-2.5 text-xs font-mono">
          <div
            v-for="item in receipt.preordered_items"
            :key="`all-${item.id}`"
            class="p-3 rounded-none bg-obsidian-950/5 border border-obsidian-950/10 space-y-0.5"
          >
            <div class="flex justify-between gap-2 font-semibold text-obsidian-950">
              <span>{{ item.quantity }}x {{ item.item_name }}</span>
              <span class="flex-shrink-0">₱{{ Number(item.subtotal).toLocaleString() }}</span>
            </div>
            <div v-if="item.cooking_preference || item.special_instructions" class="text-[11px] text-brass-800">
              {{ [item.cooking_preference, item.special_instructions].filter(Boolean).join(' • ') }}
            </div>
          </div>
        </div>
        <div class="px-5 py-3 border-t border-obsidian-950/15 bg-obsidian-950/5 flex items-center justify-between text-xs font-mono">
          <span class="uppercase text-obsidian-950/70">Pre-Order Subtotal</span>
          <span class="font-bold text-brass-800">₱{{ Number(receipt.meal_deposit_amount || 0).toLocaleString() }}</span>
        </div>
      </div>
    </div>
    </Transition>
  </div>
</template>

<style>
@media print {
  body * { visibility: hidden; }
  .receipt-paper, .receipt-paper * { visibility: visible; }
  .receipt-paper { position: absolute !important; inset: 0 auto auto 0 !important; width: 100% !important; max-height: none !important; overflow: visible !important; box-shadow: none !important; }
  .no-print, .no-print * { display: none !important; }
}
</style>
