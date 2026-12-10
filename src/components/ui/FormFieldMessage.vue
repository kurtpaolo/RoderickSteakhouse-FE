<script setup>
// Reserved-space field message slot with icon + screen-reader binding to prevent layout shift.
import { AlertCircle } from 'lucide-vue-next'

defineProps({
  id: {
    type: String,
    required: true,
  },
  error: {
    type: String,
    default: '',
  },
  helper: {
    type: String,
    default: '',
  },
})
</script>

<template>
  <div class="min-h-[1.25rem] mt-1.5">
    <p
      v-if="error"
      :id="id"
      role="alert"
      class="flex items-start gap-1.5 text-[11px] leading-snug text-rose-400"
    >
      <AlertCircle class="w-3.5 h-3.5 flex-shrink-0 mt-[1px] text-rose-400" aria-hidden="true" />
      <span>{{ error }}</span>
    </p>
    <p
      v-else-if="helper"
      :id="id"
      class="text-[11px] leading-snug text-ivory/45"
    >
      {{ helper }}
    </p>
  </div>
</template>
