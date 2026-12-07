<script setup>
import { bookingRows } from '../../utils/skeletonLayout'
import { ref, watch } from 'vue'
import { RefreshCw, CalendarX } from 'lucide-vue-next'
import api from '../../composables/useApi'

const props = defineProps({
  isOpen: Boolean,
})
const emit = defineEmits(['close', 'view-receipt'])

const bookings = ref([])
const isLoading = ref(false)
const errorMessage = ref('')

const loadMyBookings = async () => {
  isLoading.value = true
  errorMessage.value = ''
  try {
    const response = await api.get('/reservations')
    bookings.value = response.data.data || []
  } catch {
    errorMessage.value = 'Unable to load your reservations.'
  } finally {
    isLoading.value = false
  }
}

watch(() => props.isOpen, (open) => {
  if (open) {
    loadMyBookings()
  }
})
</script>

<template>
  <div v-if="isOpen" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/85">
    <div
      class="relative w-full max-w-3xl bg-espresso-900 border border-brass-400/40 rounded-xl shadow-2xl p-6 sm:p-8 max-h-[88vh] overflow-y-auto"
      @click.stop
    >
      <div class="flex items-center justify-between pb-4 border-b border-brass-400/20 mb-5">
        <h2 class="font-serif text-2xl font-bold text-ivory">My Reservations</h2>
        <div class="flex items-center gap-2">
          <button
            @click="loadMyBookings"
            :disabled="isLoading" :aria-busy="isLoading"
            class="px-2.5 py-1.5 rounded border border-brass-400/30 text-brass-300 text-[11px] hover:bg-brass-400/10 inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw class="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <button aria-label="Close" @click="emit('close')" class="text-ivory-muted hover:text-ivory text-xl p-1">✕</button>
        </div>
      </div>

      <p v-if="isLoading" role="status" class="sr-only">Loading reservations</p>
      <div v-if="errorMessage" class="p-3 bg-red-950/40 border border-red-500/40 text-red-200 text-xs">
        {{ errorMessage }}
      </div>

      <div v-else-if="!isLoading && bookings.length === 0" class="py-10 flex flex-col items-center justify-center gap-2.5 text-center text-xs text-ivory-muted">
        <CalendarX class="w-7 h-7 text-brass-400/55" />
        <span>You have no reservations yet.</span>
      </div>

      <div v-else :class="{ 'skeleton-layout': isLoading && !bookings.length }" :inert="isLoading && !bookings.length" class="space-y-3">
        <div
          v-for="b in isLoading && !bookings.length ? bookingRows : bookings"
          :key="b.id"
          class="p-4 rounded-lg bg-obsidian-950/70 border border-brass-400/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div class="space-y-1 text-xs">
            <div class="flex items-center gap-2">
              <span class="font-mono font-bold text-brass-400"><span data-skeleton-text>{{ b.reservation_code }}</span></span>
              <span data-skeleton-box class="px-2 py-0.5 rounded text-[10px] uppercase bg-brass-400/15 text-brass-300 border border-brass-400/30">
                {{ b.status }}
              </span>
            </div>
            <div class="text-ivory font-semibold">
              <span data-skeleton-text>{{ b.dining_area }} • {{ b.reservation_date }} at {{ b.time_slot }} ({{ b.guest_count }} Guests)</span>
            </div>
            <div class="text-ivory-muted font-mono text-[11px]">
              <span data-skeleton-text>Table: {{ b.assigned_table }} • Total: ₱{{ Number(b.total_amount).toLocaleString() }}</span>
            </div>
          </div>

          <button data-skeleton-box
            @click="emit('view-receipt', b)"
            class="px-3.5 py-2 rounded border border-brass-400/40 text-brass-300 text-[11px] uppercase tracking-wider hover:bg-brass-400/10 self-start sm:self-center"
          >
            {{ b.payments?.some(payment => payment.receipt_number) ? 'View restaurant receipt' : 'View booking summary' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
