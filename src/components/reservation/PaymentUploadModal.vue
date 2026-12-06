<script setup>
import { ref } from 'vue'
import api from '../../composables/useApi'
import GcashInstructions from './GcashInstructions.vue'
const props = defineProps({ booking: Object })
const emit = defineEmits(['close', 'saved'])
const amount = ref('')
const reference = ref('')
const proof = ref(null)
const type = ref('table_deposit')
const busy = ref(false)
const error = ref('')
const key = crypto.randomUUID()
const submit = async () => {
  if (!proof.value || busy.value) return
  busy.value = true; error.value = ''
  try {
    const form = new FormData()
    form.append('amount', amount.value); form.append('payment_reference_no', reference.value.trim())
    form.append('payment_type', type.value); form.append('payment_method', 'gcash'); form.append('proof_file', proof.value)
    await api.post(`/reservations/${props.booking.reservation_code}/payments`, form, { headers: { 'Idempotency-Key': key } })
    emit('saved'); emit('close')
  } catch (err) { error.value = Object.values(err?.response?.data?.errors || {})[0]?.[0] || err?.response?.data?.message || 'Unable to submit payment.' }
  finally { busy.value = false }
}
</script>
<template>
  <div role="dialog" aria-modal="true" aria-labelledby="additional-payment-title" class="fixed inset-0 z-50 bg-obsidian-950/90 flex items-center justify-center p-4" @keydown.esc="!busy && emit('close')">
    <form @submit.prevent="submit" class="max-w-md w-full bg-obsidian-900 border border-ivory/20 p-6 space-y-4">
      <h2 id="additional-payment-title">Additional GCash payment · {{ booking.reservation_code }}</h2>
      <GcashInstructions />
      <label class="block">Purpose<select v-model="type" class="block w-full bg-obsidian-950 p-2"><option value="table_deposit">Table charge</option><option value="meal_preorder">Preorder payment</option></select></label>
      <label class="block">Amount<input v-model="amount" type="number" min="0.01" max="99999999.99" step="0.01" required class="block w-full bg-obsidian-950 p-2" /></label>
      <label class="block">GCash reference<input v-model="reference" maxlength="80" required class="block w-full bg-obsidian-950 p-2" /></label>
      <label class="block">Payment proof<input type="file" accept="image/jpeg,image/png,image/webp,image/avif,application/pdf" required @change="proof = $event.target.files?.[0] || null" class="block w-full" /></label>
      <p v-if="error" role="alert" class="text-rose-300 text-xs">{{ error }}</p>
      <button :disabled="busy" class="border p-2">{{ busy ? 'Submitting…' : 'Submit proof' }}</button>
      <button aria-label="Close" type="button" :disabled="busy" @click="emit('close')" class="border p-2 ml-3">Cancel</button>
    </form>
  </div>
</template>
