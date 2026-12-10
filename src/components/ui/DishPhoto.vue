<script setup>
import { ref } from 'vue'
import { UtensilsCrossed } from 'lucide-vue-next'

defineOptions({ inheritAttrs: false })
defineProps({ src: { type: String, required: true }, alt: { type: String, required: true }, iconClass: String })
const emit = defineEmits(['error'])
const state = ref('loading')
const failed = () => {
  state.value = 'failed'
  emit('error')
}
</script>

<template>
  <span class="dish-photo" :class="{ 'lux-skeleton': state === 'loading' }" :aria-busy="state === 'loading'">
    <img
      v-if="state !== 'failed'"
      v-bind="$attrs"
      :src="src"
      :alt="alt"
      :class="{ 'dish-photo-pending': state === 'loading' }"
      @load="state = 'ready'"
      @error="failed"
    />
    <UtensilsCrossed
      v-if="state !== 'ready'"
      aria-hidden="true"
      class="dish-photo-icon"
      :class="[iconClass, { 'cutlery-loading': state === 'loading' }]"
    />
  </span>
</template>

<style scoped>
.dish-photo {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
.dish-photo img,
.dish-photo-icon {
  grid-area: 1 / 1;
}
.dish-photo-pending {
  opacity: 0;
  transform: scale(1.02);
}
@media (prefers-reduced-motion: no-preference) {
  .dish-photo img {
    transition-property: opacity, transform;
    transition-duration: var(--duration-normal), 480ms;
    transition-timing-function: var(--ease-out);
  }
}
</style>
