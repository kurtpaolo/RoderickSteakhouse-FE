<script setup>
import LoadingPlaceholder from './components/ui/LoadingPlaceholder.vue'
import RouteProgressBar from './components/ui/RouteProgressBar.vue'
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
const { authToken, isAuthenticated, isStaffOrAdmin, role, fetchMe, isSigningOut, user } = useAuth()
const { loadBootstrap } = usePublicData()

const isAdminArea = computed(() => Boolean(route.meta.isAdminArea))

// Track navigation order so page glides move smoothly along the nav bar with zero fade blink
const ROUTE_ORDER = {
  '/': 0,
  '/about': 1,
  '/location': 2,
  '/menu': 3,
  '/my-bookings': 4,
  '/reserve': 5,
  '/admin/login': 10,
  '/admin/bookings': 11,
  '/admin/tables': 12,
  '/admin/menu': 13,
  '/admin/inventory': 14,
  '/admin/audit-logs': 15,
}
const pageTransitionName = ref('page-glide-forward')
watch(() => route.path, (toPath, fromPath) => {
  const toRank = ROUTE_ORDER[toPath] ?? 0
  const fromRank = ROUTE_ORDER[fromPath] ?? 0
  pageTransitionName.value = toRank >= fromRank ? 'page-glide-forward' : 'page-glide-back'
})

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

// Keep every open tab aligned with the single active browser session and role
const enforceSessionRoute = () => {
  if (isSigningOut.value) return

  if (isAuthenticated.value && isAuthOpen.value) {
    isAuthOpen.value = false
    pendingReserveTarget.value = null
  }

  if (!isAuthenticated.value) {
    isSettingsOpen.value = false
    closeReceipt()
    if (route.meta.requiresAdmin) {
      router.replace('/admin/login')
    }
    return
  }

  if (!isStaffOrAdmin.value && route.meta.isAdminArea) {
    router.replace('/')
    return
  }

  if (isStaffOrAdmin.value && (route.path === '/admin/login' || route.name === 'my-bookings')) {
    router.replace(role.value === 'staff' ? '/admin/inventory' : '/admin/bookings')
  }
}

const handleSessionChanged = async () => {
  if (authToken.value && !isAuthenticated.value) {
    await fetchMe(true)
  }
  enforceSessionRoute()
}

watch([isAuthenticated, isStaffOrAdmin, role, () => route.path], enforceSessionRoute)

const refreshPublicData = () => { if (!isAdminArea.value && document.visibilityState === 'visible') loadBootstrap(true).catch(() => {}) }
onUnmounted(() => {
  clearInterval(publicRefreshTimer)
  window.removeEventListener('focus', refreshPublicData)
  window.removeEventListener('roderick-signed-out', handleSignedOut)
  window.removeEventListener('roderick-session-changed', handleSessionChanged)
})
onMounted(() => {
  publicRefreshTimer = setInterval(refreshPublicData, 60000)
  window.addEventListener('focus', refreshPublicData)
  window.addEventListener('roderick-signed-out', handleSignedOut)
  window.addEventListener('roderick-session-changed', handleSessionChanged)
  if (!isAdminArea.value) {
    loadBootstrap().catch(() => {})
    fetchMe()
  }
})

const handleOpenAuth = () => {
  pendingReserveTarget.value = null
  isAuthOpen.value = true
}

const handleOpenReserve = () => {
  const target = '/reserve'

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
    <RouteProgressBar />

    <Navbar
      v-if="!isAdminArea"
      @open-reserve="handleOpenReserve()"
      @open-auth="handleOpenAuth"
      @open-settings="isSettingsOpen = true"
    />

    <main class="page-stage flex-1 overflow-x-clip">
      <router-view v-slot="{ Component, route: currentRoute }">
        <Transition :name="pageTransitionName">
          <component
            :is="Component"
            :key="currentRoute.path"
            @open-reserve="handleOpenReserve"
            @open-auth="handleOpenAuth"
            @view-bookings="handleOpenMyBookings"
            @view-receipt="openReceipt"
          />
        </Transition>
      </router-view>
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

    <Transition name="lux-modal">
      <ReceiptModal
        v-if="receiptBooking"
        :key="receiptBooking.reservation_code"
        :booking="receiptBooking"
        @loading="loadingReceipt = $event ? receiptBooking.reservation_code : null"
        @close="closeReceipt"
      />
    </Transition>

    <Transition name="lux-modal">
      <div v-if="isSigningOut" class="fixed inset-0 z-[100] grid place-items-center p-4 bg-obsidian-950/85 backdrop-blur-sm">
        <LoadingPlaceholder label="Signing out..." />
      </div>
    </Transition>
    <BackToTopButton />
  </div>
</template>
