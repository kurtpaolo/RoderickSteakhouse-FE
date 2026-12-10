<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { ArrowUp } from 'lucide-vue-next'

const isVisible = ref(false)

const handleScroll = () => {
  isVisible.value = window.scrollY > 220
}

const scrollToTop = () => {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

onMounted(() => {
  handleScroll()
  window.addEventListener('scroll', handleScroll, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleScroll)
})
</script>

<template>
  <Transition
    enter-active-class="transition-[opacity,transform] duration-200 ease-out"
    enter-from-class="opacity-0 translate-y-2"
    enter-to-class="opacity-100 translate-y-0"
    leave-active-class="transition-[opacity,transform] duration-150 ease-out"
    leave-from-class="opacity-100 translate-y-0"
    leave-to-class="opacity-0 translate-y-2"
  >
    <button
      v-if="isVisible"
      type="button"
      @click="scrollToTop"
      aria-label="Back to top"
      title="Back to top"
      class="lux-btn fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-30 w-10 h-10 bg-obsidian-950/95 border border-ivory/25 text-ivory/80 hover:bg-ivory/90 hover:text-obsidian-950 hover:border-ivory/90 shadow-xl flex items-center justify-center focus:outline-none focus-visible:border-brass-300"
    >
      <ArrowUp class="w-4 h-4" />
    </button>
  </Transition>
</template>
