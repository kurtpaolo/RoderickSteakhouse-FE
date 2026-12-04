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
    enter-active-class="transition-opacity duration-200"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition-opacity duration-150"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <button
      v-if="isVisible"
      type="button"
      @click="scrollToTop"
      aria-label="Back to top"
      title="Back to top"
      class="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-30 w-10 h-10 rounded-lg bg-obsidian-950/95 border border-brass-400/50 text-brass-400 hover:bg-brass-400 hover:text-obsidian-950 hover:border-brass-400 shadow-xl flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-brass-300"
    >
      <ArrowUp class="w-4 h-4" />
    </button>
  </Transition>
</template>
