<script setup>
import LoadingPlaceholder from './components/ui/LoadingPlaceholder.vue'
import { provide, ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Navbar from './components/layout/Navbar.vue'
import Footer from './components/layout/Footer.vue'
import AuthModal from './components/auth/AuthModal.vue'
import AccountSettingsModal from './components/auth/AccountSettingsModal.vue'
import ReceiptModal from './components/ui/ReceiptModal.vue'
import BackToTopButton from './components/ui/BackToTopButton.vue'
import { useAuth } from './composables/useAuth'
import { usePublicData } from './composables/usePublicData'

const route = useRoute()
const router = useRouter()
const { isAuthenticated, fetchMe, isSigningOut, user } = useAuth()
const { loadBootstrap } = usePublicData()

const isAdminArea = computed(() => Boolean(route.meta.isAdminArea))

const isAuthOpen = ref(false)
const isSettingsOpen = ref(false)
const receiptBooking = ref(null)
const loadingReceipt = ref(null)
provide('loadingReceipt', loadingReceipt)
const openReceipt = booking => {
  receiptBooking.value = booking
  loadingReceipt.value = booking.reservation_code
}
const closeReceipt = () => {
  receiptBooking.value = loadingReceipt.value = null
}
watch([() => route.fullPath, () => user.value?.id], closeReceipt)
const pendingReserveTarget = ref(null)

let publicRefreshTimer
const handleSignedOut = () => {
  isAuthOpen.value = false
  isSettingsOpen.value = false
  closeReceipt()
  pendingReserveTarget.value = null
  router.replace('/').then(() => window.scrollTo({ top: 0, behavior: 'instant' }))
}
const refreshPublicData = () => { if (!isAdminArea.value && document.visibilityState === 'visible') loadBootstrap(true).catch(() => {}) }
onUnmounted(() => { clearInterval(publicRefreshTimer); window.removeEventListener('focus', refreshPublicData); window.removeEventListener('roderick-signed-out', handleSignedOut) })
onMounted(() => {
  publicRefreshTimer = setInterval(refreshPublicData, 60000)
  window.addEventListener('focus', refreshPublicData)
  window.addEventListener('roderick-signed-out', handleSignedOut)
  if (!isAdminArea.value) {
    loadBootstrap().catch(() => {})
    fetchMe()
  }
})

const handleOpenAuth = () => {
  pendingReserveTarget.value = null
  isAuthOpen.value = true
}

const handleOpenReserve = (dishId = null) => {
  const target = typeof dishId === 'number'
    ? { path: '/reserve', query: { dish: dishId } }
    : '/reserve'

  if (!isAuthenticated.value) {
    pendingReserveTarget.value = target
    isAuthOpen.value = true
    return
  }

  router.push(target)
}

const handleLoginSuccess = () => {
  isAuthOpen.value = false
  if (pendingReserveTarget.value) {
    const dest = pendingReserveTarget.value
    pendingReserveTarget.value = null
    router.push(dest)
  }
}

const handleOpenMyBookings = () => {
  router.push('/my-bookings')
}

</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory flex flex-col font-sans selection:bg-brass-400 selection:text-obsidian-950">
    <Navbar
      v-if="!isAdminArea"
      @open-reserve="handleOpenReserve()"
      @open-auth="handleOpenAuth"
      @open-settings="isSettingsOpen = true"
    />

    <main class="page-stage flex-1">
      <router-view
        @open-reserve="handleOpenReserve"
        @open-auth="handleOpenAuth"
        @view-bookings="handleOpenMyBookings"
        @view-receipt="openReceipt"
      />
    </main>

    <Footer
      v-if="!isAdminArea"
      @open-reserve="handleOpenReserve()"
      @open-auth="handleOpenAuth"
    />

    <AuthModal
      :is-open="isAuthOpen"
      @close="isAuthOpen = false"
      @login-success="handleLoginSuccess"
    />

    <AccountSettingsModal
      :is-open="isSettingsOpen"
      @close="isSettingsOpen = false"
    />

    <ReceiptModal
      v-if="receiptBooking" :key="receiptBooking.reservation_code" :booking="receiptBooking"
      @loading="loadingReceipt = $event ? receiptBooking.reservation_code : null" @close="closeReceipt"
    />

    <div v-if="isSigningOut" class="fixed inset-0 z-[100] grid place-items-center bg-obsidian-950/80">
      <LoadingPlaceholder label="Signing out" class="w-48 bg-obsidian-900 border border-ivory/20" />
    </div>
    <BackToTopButton />
  </div>
</template>
