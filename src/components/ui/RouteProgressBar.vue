<script setup>
// Top brass navigation progress hairline driven by Vue Router hooks (GPU scaleX, zero page blink).
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()
const isVisible = ref(false)
const progress = ref(0)
let finishTimer = null
let hideTimer = null
let removeBefore = null
let removeAfter = null
let removeError = null

const start = () => {
  clearTimeout(finishTimer)
  clearTimeout(hideTimer)
  isVisible.value = true
  progress.value = 0.25
  requestAnimationFrame(() => {
    if (isVisible.value && progress.value < 0.78) progress.value = 0.78
  })
}

const complete = () => {
  if (!isVisible.value) return
  progress.value = 1
  clearTimeout(finishTimer)
  clearTimeout(hideTimer)
  finishTimer = setTimeout(() => {
    isVisible.value = false
    hideTimer = setTimeout(() => {
      progress.value = 0
    }, 180)
  }, 160)
}

onMounted(() => {
  removeBefore = router.beforeEach((to, from) => {
    if (to.path !== from.path) start()
  })
  removeAfter = router.afterEach(() => complete())
  removeError = router.onError(() => complete())
})

onUnmounted(() => {
  clearTimeout(finishTimer)
  clearTimeout(hideTimer)
  removeBefore?.()
  removeAfter?.()
  removeError?.()
})
</script>

<template>
  <div
    aria-hidden="true"
    class="pointer-events-none fixed top-0 left-0 right-0 z-[120] h-[2px] overflow-hidden transition-opacity duration-150"
    :class="isVisible ? 'opacity-100' : 'opacity-0'"
  >
    <div
      class="h-full w-full origin-left bg-gradient-to-r from-brass-500 via-brass-300 to-ivory/90 transition-transform duration-200 ease-out"
      :style="{ transform: `scaleX(${progress})` }"
    ></div>
  </div>
</template>
