<script setup>
import { computed, ref, watch } from 'vue'
import { X } from 'lucide-vue-next'

const props = defineProps({
  isOpen: Boolean,
  receipt: Object,
})
const emit = defineEmits(['close'])

const showAllItems = ref(false)
const RECEIPT_PREVIEW_LIMIT = 4

const latestPayment = computed(() => {
  return [...(props.receipt?.payments || [])].filter(p => p.receipt_number).sort((a,b) => b.id-a.id)[0] || null
})

watch(() => [props.isOpen, props.receipt?.id], () => {
  showAllItems.value = false
})

const issuedDateDisplay = computed(() => {
  const raw = latestPayment.value?.verified_at || props.receipt?.created_at
  if (!raw) return 'Pending'
  return new Date(raw).toLocaleString()
})

const handlePrint = () => {
  window.print()
}
</script>

<template>
  <div v-if="isOpen && receipt" role="dialog" aria-modal="true" aria-label="Reservation payment acknowledgement" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/85" @click="emit('close')">
    <div
      class="receipt-paper relative w-full max-w-lg bg-ivory text-obsidian-950 shadow-2xl p-6 sm:p-7 border border-obsidian-950/20 overflow-hidden max-h-[90vh] overflow-y-auto"
      @click.stop
    >
      <div class="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-brass-600 via-brass-400 to-brass-600"></div>

      <div class="flex items-center justify-between pb-3 border-b border-obsidian-950/10 no-print">
        <span class="text-[10px] font-mono uppercase tracking-widest text-obsidian-950/60 font-semibold">
          Reservation Payment Acknowledgement
        </span>
        <div class="flex items-center gap-2">
          <button
            @click="handlePrint"
            class="px-3 py-1 rounded bg-obsidian-950 text-ivory text-xs font-semibold hover:bg-obsidian-800 transition-colors flex items-center gap-1"
          >
            Print Slip
          </button>
          <button aria-label="Close"
            @click="emit('close')"
            class="p-1 text-obsidian-950/60 hover:text-obsidian-950 text-base leading-none"
          >
            ✕
          </button>
        </div>
      </div>

      <div class="pt-4 space-y-4">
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
          <div class="flex justify-between">
            <span class="text-obsidian-950/70">Receipt No:</span>
            <span class="font-bold text-obsidian-950">{{ latestPayment?.receipt_number || 'Pending Verification' }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-obsidian-950/70">Reservation Code:</span>
            <span class="font-bold text-obsidian-950">{{ receipt.reservation_code }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-obsidian-950/70">Issued Date:</span>
            <span>{{ issuedDateDisplay }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-obsidian-950/70">Guest Name:</span>
            <span>{{ receipt.customer?.name || 'Guest' }}</span>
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
              <span>{{ receipt.guest_count }} Guests</span>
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
              class="no-print w-full mt-1 py-1.5 rounded border border-obsidian-950/20 text-obsidian-950/80 text-[10px] font-mono uppercase tracking-wider hover:bg-obsidian-950/10 transition-colors"
            >
              View All ({{ receipt.preordered_items.length }} Items)
            </button>
          </div>
        </div>

        <div class="space-y-1.5 pt-2 border-t border-obsidian-950/15">
          <div class="flex justify-between text-xs">
            <span class="text-obsidian-950/80">Table Reservation Charge:</span>
            <span class="font-mono font-bold">₱{{ Number(receipt.table_deposit_amount || 0).toLocaleString() }}</span>
          </div>
          <div v-if="Number(receipt.meal_deposit_amount) > 0" class="flex justify-between text-xs">
            <span class="text-obsidian-950/80">Food Preorder Charge:</span>
            <span class="font-mono font-bold">₱{{ Number(receipt.meal_deposit_amount).toLocaleString() }}</span>
          </div>
          <div v-if="latestPayment" class="flex justify-between text-xs text-obsidian-950/60 font-mono">
            <span>Payment Channel:</span>
            <span class="uppercase">{{ latestPayment.payment_method }}</span>
          </div>
          <div v-if="latestPayment?.payment_reference_no" class="flex justify-between text-xs text-obsidian-950/60 font-mono">
            <span>Reference ID:</span>
            <span>{{ latestPayment.payment_reference_no }}</span>
          </div>

          <div class="flex justify-between text-sm font-bold pt-2 border-t border-dashed border-obsidian-950/20 text-obsidian-950">
            <span>TOTAL AMOUNT:</span>
            <span class="font-mono text-base text-brass-800">₱{{ Number(receipt.total_amount || 0).toLocaleString() }}</span>
          </div>
        </div>

        <div v-if="receipt.payment_summary" class="border-t border-obsidian-950/20 pt-3 space-y-1 text-xs">
          <div>Verified payments: ₱{{ Number(receipt.payment_summary.received).toFixed(2) }}</div>
          <div>Recorded refunds: ₱{{ Number(receipt.payment_summary.refunded).toFixed(2) }}</div>
          <div>Net verified payments: ₱{{ Number(receipt.payment_summary.credit).toFixed(2) }}</div>
          <div>Balance: ₱{{ Number(receipt.payment_summary.balance).toFixed(2) }}</div>
          <div v-if="Number(receipt.payment_summary.overpayment) > 0">Overpayment awaiting reconciliation: ₱{{ Number(receipt.payment_summary.overpayment).toFixed(2) }}</div>
        </div>
        <div class="text-center pt-1 text-[10px] text-obsidian-950/50 space-y-0.5">
          <p class="font-semibold text-obsidian-950/70">Status: {{ receipt.status }}</p>
          <p>Present this reservation code or receipt slip upon arrival.</p>
        </div>
      </div>
    </div>

    <!-- All Pre-Ordered Items Modal -->
    <div
      v-if="showAllItems && receipt.preordered_items?.length"
      class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-obsidian-950/90 no-print"
      @click.stop="showAllItems = false"
    >
      <div class="w-full max-w-md bg-ivory text-obsidian-950 border border-brass-400 rounded-xl shadow-2xl overflow-hidden max-h-[85vh] flex flex-col" @click.stop>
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
            class="p-3 rounded-lg bg-obsidian-950/5 border border-obsidian-950/10 space-y-0.5"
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
