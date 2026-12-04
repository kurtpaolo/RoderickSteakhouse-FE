<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Navbar from './components/layout/Navbar.vue'
import Footer from './components/layout/Footer.vue'
import AuthModal from './components/auth/AuthModal.vue'
import AccountSettingsModal from './components/auth/AccountSettingsModal.vue'
import MyReservationsModal from './components/reservation/MyReservationsModal.vue'
import ReceiptModal from './components/ui/ReceiptModal.vue'
import BackToTopButton from './components/ui/BackToTopButton.vue'
import { useAuth } from './composables/useAuth'
import { usePublicData } from './composables/usePublicData'

const route = useRoute()
const router = useRouter()
const { isAuthenticated, fetchMe } = useAuth()
const { loadBootstrap } = usePublicData()

const isAdminArea = computed(() => Boolean(route.meta.isAdminArea))

const isAuthOpen = ref(false)
const isSettingsOpen = ref(false)
const isMyBookingsOpen = ref(false)
const isReceiptOpen = ref(false)
const activeReceipt = ref(null)
const pendingReserveTarget = ref(null)

onMounted(() => {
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

const handleBookingConfirmed = (newBooking) => {
  activeReceipt.value = newBooking
}

const handleOpenMyBookings = () => {
  isMyBookingsOpen.value = true
}

const handleViewReceipt = (booking) => {
  activeReceipt.value = booking
  isReceiptOpen.value = true
}
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory flex flex-col font-sans selection:bg-brass-400 selection:text-obsidian-950">
    <Navbar
      v-if="!isAdminArea"
      @open-reserve="handleOpenReserve()"
      @open-auth="handleOpenAuth"
      @open-my-bookings="isMyBookingsOpen = true"
      @open-settings="isSettingsOpen = true"
    />

    <main class="flex-1">
      <router-view
        @open-reserve="handleOpenReserve"
        @open-auth="handleOpenAuth"
        @view-bookings="handleOpenMyBookings"
        @confirmed="handleBookingConfirmed"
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

    <MyReservationsModal
      :is-open="isMyBookingsOpen"
      @close="isMyBookingsOpen = false"
      @view-receipt="handleViewReceipt"
    />

    <ReceiptModal
      :is-open="isReceiptOpen"
      :receipt="activeReceipt"
      @close="isReceiptOpen = false"
    />

    <BackToTopButton />
  </div>
</template>
