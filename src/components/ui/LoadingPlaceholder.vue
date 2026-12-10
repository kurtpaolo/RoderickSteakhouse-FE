<script setup>
// Editorial obsidian-and-brass status pop-up for blocking async transitions (e.g. Signing Out).
defineProps({
  label: { type: String, required: true },
  detail: { type: String, default: '' },
})
</script>

<template>
  <div
    role="status"
    aria-live="polite"
    class="lux-modal-panel relative w-full max-w-[280px] bg-obsidian-900/95 border border-brass-400/35 shadow-[0_24px_64px_rgba(0,0,0,0.75)] overflow-hidden"
  >
    <!-- Top brass hairline crown -->
    <div aria-hidden="true" class="h-px w-full bg-gradient-to-r from-transparent via-brass-300/85 to-transparent"></div>

    <div class="px-7 py-6 flex flex-col items-center text-center space-y-4">
      <!-- Orbital brass ring + architectural diamond mark -->
      <div aria-hidden="true" class="relative w-11 h-11 flex items-center justify-center">
        <span class="absolute inset-0 border border-ivory/15"></span>
        <svg class="lux-orbit w-9 h-9 text-brass-300" viewBox="0 0 36 36" fill="none">
          <circle cx="18" cy="18" r="14" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.25" />
          <path d="M18 4 A14 14 0 0 1 32 18" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" />
        </svg>
        <svg class="absolute w-3 h-3 text-ivory/90" viewBox="0 0 16 16" fill="none">
          <path d="M8 2L14 8L8 14L2 8L8 2Z" stroke="currentColor" stroke-width="1.25" />
        </svg>
      </div>

      <div class="space-y-1">
        <span class="block font-bacasime text-lg tracking-[0.16em] uppercase text-ivory leading-none">
          {{ label }}
        </span>
        <span v-if="detail" class="block font-alegreya text-xs text-ivory/60 leading-snug">
          {{ detail }}
        </span>
      </div>

      <!-- Indeterminate brass shimmer track -->
      <div aria-hidden="true" class="relative h-[2px] w-full overflow-hidden bg-ivory/10">
        <span class="progress-line block h-full w-2/5 bg-gradient-to-r from-transparent via-brass-300 to-transparent"></span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.progress-line {
  transform: translateX(80%);
}
@media (prefers-reduced-motion: no-preference) {
  .progress-line {
    animation: action-progress 1.25s var(--ease-in-out) infinite;
  }
  .lux-orbit {
    animation: lux-spin 1.1s linear infinite;
  }
  @keyframes lux-spin {
    to { transform: rotate(360deg); }
  }
}
</style>
