<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Home, LogOut, Loader2, Menu, X } from 'lucide-vue-next'
import { useAuth } from '../../composables/useAuth'
import { useAdminData } from '../../composables/useAdminData'

const route = useRoute()
const router = useRouter()
const { logout, role, isSigningOut } = useAuth()
const { startAutoSync, stopAutoSync, clearAdminData } = useAdminData()

const isMobileMenuOpen = ref(false)
const headerRef = ref(null)

const adminNavItems = computed(() => [
  ...(role.value === 'admin' ? [
    { name: 'BOOKINGS', path: '/admin/bookings' },
    { name: 'TABLES', path: '/admin/tables' },
  ] : []),
  { name: 'MENU', path: '/admin/menu' },
  { name: 'INVENTORY', path: '/admin/inventory' },
  ...(role.value === 'admin' ? [
    { name: 'AUDIT LOG', path: '/admin/audit-logs' },
  ] : []),
])

watch(() => route.fullPath, () => {
  isMobileMenuOpen.value = false
})

const navigateTo = (path) => {
  isMobileMenuOpen.value = false
  router.push(path)
}

const handleSignOut = async () => {
  isMobileMenuOpen.value = false
  stopAutoSync()
  clearAdminData()
  await logout()
  router.replace('/')
}

const handleClickOutside = (event) => {
  // Ignore clicks whose original target (such as a swapped v-if SVG icon) was detached from the DOM.
  if (!event.target?.isConnected) return
  if (headerRef.value && !headerRef.value.contains(event.target)) {
    isMobileMenuOpen.value = false
  }
}

const handleEscape = (event) => {
  if (event.key === 'Escape') isMobileMenuOpen.value = false
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
  document.addEventListener('keydown', handleEscape)
  startAutoSync(async () => {
    clearAdminData()
    await logout()
    router.replace('/')
  })
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
  document.removeEventListener('keydown', handleEscape)
  stopAutoSync()
})
</script>

<template>
  <header ref="headerRef" class="sticky top-0 z-40 w-full bg-obsidian-950/90 backdrop-blur-md border-b border-ivory/10">
    <div class="max-w-[1440px] mx-auto px-4 sm:px-10 lg:px-14 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-4">
      <!-- Minimal Wordmark matching Navbar & Footer -->
      <button
        type="button"
        @click="navigateTo(role === 'admin' ? '/admin/bookings' : '/admin/inventory')"
        class="group flex items-baseline gap-1.5 sm:gap-2.5 select-none text-left focus:outline-none min-w-0"
      >
        <span class="font-bacasime text-lg sm:text-2xl tracking-[0.16em] sm:tracking-[0.18em] uppercase text-ivory group-hover:text-brass-200 transition-colors leading-none">
          RODERICK
        </span>
        <span class="font-italianno text-xl sm:text-[1.7rem] text-brass-300/85 leading-none">
          Steakhouse
        </span>
        <span class="hidden sm:inline-block self-center ml-1 px-1.5 py-0.5 border border-brass-400/35 text-[9px] font-sans uppercase tracking-[0.22em] text-brass-300 leading-none">
          Ops
        </span>
      </button>

      <!-- Desktop Admin Navigation -->
      <nav class="hidden lg:flex items-center gap-6 xl:gap-8 text-[11px] uppercase tracking-[0.22em] font-sans">
        <button
          v-for="item in adminNavItems"
          :key="item.path"
          type="button"
          @click="navigateTo(item.path)"
          class="relative py-2 transition-colors hover:text-ivory"
          :class="route.path === item.path ? 'text-ivory font-medium' : 'text-ivory/55 font-normal'"
        >
          {{ item.name }}
          <span
            v-if="route.path === item.path"
            class="absolute bottom-0 left-0 w-full h-[1.5px] bg-brass-300/85"
          ></span>
        </button>
      </nav>

      <!-- Right Controls -->
      <div class="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
        <router-link
          to="/" aria-label="Return to public site"
          class="hidden lg:inline-flex lux-btn h-9 px-3.5 border border-ivory/20 text-ivory/75 font-sans text-[10px] uppercase tracking-[0.2em] hover:border-ivory/55 hover:text-ivory items-center gap-1.5"
        >
          <Home class="w-3.5 h-3.5" />
          <span>Home</span>
        </router-link>

        <button
          type="button"
          aria-label="Sign out" :disabled="isSigningOut" @click="handleSignOut"
          class="hidden lg:inline-flex lux-btn h-9 px-3.5 border border-rose-500/35 text-rose-300 font-sans text-[10px] uppercase tracking-[0.2em] hover:bg-rose-500/10 hover:border-rose-400/60 items-center gap-1.5 disabled:opacity-50"
          :aria-busy="isSigningOut"
        >
          <Loader2 v-if="isSigningOut" class="w-3.5 h-3.5 animate-spin" />
          <LogOut v-else class="w-3.5 h-3.5" />
          <span>{{ isSigningOut ? 'Signing out...' : 'Sign Out' }}</span>
        </button>

        <!-- Mobile & Tablet 3-Line Menu Trigger -->
        <button
          type="button"
          @click.stop="isMobileMenuOpen = !isMobileMenuOpen"
          :aria-expanded="isMobileMenuOpen"
          aria-controls="mobile-admin-nav"
          aria-label="Toggle operations menu"
          class="lg:hidden lux-btn relative h-9 w-9 bg-obsidian-900 border flex items-center justify-center"
          :class="isMobileMenuOpen
            ? 'border-brass-300/70 text-ivory'
            : 'border-ivory/20 text-ivory/80 hover:border-ivory/55 hover:text-ivory'"
        >
          <Menu
            aria-hidden="true"
            class="w-4 h-4 pointer-events-none transition-all duration-200"
            :class="isMobileMenuOpen ? 'opacity-0 scale-75 rotate-90 absolute' : 'opacity-100 scale-100 rotate-0'"
          />
          <X
            aria-hidden="true"
            class="w-4 h-4 pointer-events-none transition-all duration-200"
            :class="isMobileMenuOpen ? 'opacity-100 scale-100 rotate-0' : 'opacity-0 scale-75 -rotate-90 absolute'"
          />
        </button>
      </div>
    </div>

    <!-- Mobile & Tablet Top-to-Bottom Animated Admin Drawer -->
    <div
      class="lg:hidden absolute top-full inset-x-0 z-50 mobile-drawer"
      :class="{ 'is-open': isMobileMenuOpen }"
      :aria-hidden="!isMobileMenuOpen"
    >
      <nav
        id="mobile-admin-nav"
        aria-label="Operations navigation"
        class="min-h-0 overflow-hidden bg-obsidian-950 border-b border-ivory/15 shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
      >
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-400/60 to-transparent"></div>

        <div class="px-4 py-3 divide-y divide-ivory/10">
          <div class="space-y-0.5 pb-2">
            <button
              v-for="item in adminNavItems"
              :key="item.path"
              type="button"
              @click="navigateTo(item.path)"
              class="w-full min-h-[44px] px-3 flex items-center justify-between text-left font-sans text-[11px] uppercase tracking-[0.24em] transition-colors border-l-2"
              :class="route.path === item.path
                ? 'border-brass-300 text-ivory font-semibold bg-ivory/[0.04]'
                : 'border-transparent text-ivory/65 hover:text-ivory hover:bg-ivory/[0.03]'"
            >
              <span>{{ item.name }}</span>
            </button>
          </div>

          <div class="pt-3 pb-1 grid grid-cols-2 gap-2.5">
            <router-link
              to="/"
              @click="isMobileMenuOpen = false"
              class="lux-btn min-h-[44px] px-3 border border-ivory/20 bg-white/[0.03] text-ivory/85 font-sans text-[10px] uppercase tracking-[0.2em] hover:border-ivory/55 hover:text-ivory inline-flex items-center justify-center gap-1.5"
            >
              <Home class="w-3.5 h-3.5" />
              <span>Public Site</span>
            </router-link>

            <button
              type="button"
              :disabled="isSigningOut"
              @click="handleSignOut"
              :aria-busy="isSigningOut"
              class="lux-btn min-h-[44px] px-3 border border-rose-500/35 bg-rose-500/10 text-rose-200 font-sans text-[10px] uppercase tracking-[0.2em] hover:bg-rose-500/20 hover:border-rose-400/60 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Loader2 v-if="isSigningOut" class="w-3.5 h-3.5 animate-spin" />
              <LogOut v-else class="w-3.5 h-3.5" />
              <span>{{ isSigningOut ? 'Signing out...' : 'Sign Out' }}</span>
            </button>
          </div>
        </div>
      </nav>
    </div>
  </header>
</template>
