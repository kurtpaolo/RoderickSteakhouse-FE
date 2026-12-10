<script setup>
// Reusable GPU-composited skeleton bar with warm dark (obsidian) and paper (receipt) tones.
import { computed } from 'vue'

const props = defineProps({
  tone: {
    type: String,
    default: 'dark',
    validator: (v) => ['dark', 'paper'].includes(v),
  },
  rounded: {
    type: String,
    default: 'none',
    validator: (v) => ['none', 'sm', 'pill', 'full'].includes(v),
  },
})

const radiusClass = computed(() => {
  if (props.rounded === 'sm') return 'rounded-[2px]'
  if (props.rounded === 'pill' || props.rounded === 'full') return 'rounded-full'
  return 'rounded-none'
})
</script>

<template>
  <span
    aria-hidden="true"
    class="lux-skeleton block"
    :class="[tone === 'paper' ? 'lux-skeleton--paper' : '', radiusClass]"
  ></span>
</template>
