<script setup>
import { Loader2 } from 'lucide-vue-next'

defineProps({
  label: { type: String, required: true },
})
</script>

<template>
  <div
    role="status"
    aria-live="polite"
    class="lux-modal-panel inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-sm bg-obsidian-900 border border-ivory/20 text-ivory font-sans text-[11px] font-semibold tracking-[0.22em] uppercase shadow-[0_20px_50px_rgba(0,0,0,0.75)]"
  >
    <Loader2 class="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
    <span>{{ label }}</span>
  </div>
</template>
