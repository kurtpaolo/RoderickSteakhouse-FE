<script setup>
defineProps({ label: { type: String, required: true } })
</script>

<template>
  <div role="status" class="space-y-3 p-4">
    <span class="block text-center font-sans text-[11px] uppercase tracking-[0.2em] text-ivory">{{ label }}</span>
    <div aria-hidden="true" class="h-0.5 overflow-hidden bg-ivory/15">
      <span class="progress-line block h-full w-1/3 bg-ivory/80"></span>
    </div>
  </div>
</template>

<style scoped>
.progress-line { transform: translateX(100%); }
@media (prefers-reduced-motion: no-preference) {
  .progress-line { animation: action-progress 1.25s ease-in-out infinite alternate; }
}
</style>
