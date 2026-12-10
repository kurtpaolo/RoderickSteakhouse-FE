<script setup>
import { onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Home, LogOut, Loader2 } from 'lucide-vue-next'
import { useAuth } from '../../composables/useAuth'
import { useAdminData } from '../../composables/useAdminData'

const route = useRoute()
const router = useRouter()
const { logout, role, isSigningOut } = useAuth()
const { startAutoSync, stopAutoSync, clearAdminData } = useAdminData()

const adminNavItems = [
  ...(role.value === 'admin' ? [
    { name: 'BOOKINGS', path: '/admin/bookings' },
    { name: 'TABLES', path: '/admin/tables' },
  ] : []),
  { name: 'MENU', path: '/admin/menu' },
  { name: 'INVENTORY', path: '/admin/inventory' },
  ...(role.value === 'admin' ? [
    { name: 'AUDIT LOG', path: '/admin/audit-logs' },
  ] : []),
]

const navigateTo = (path) => {
  router.push(path)
}

const handleSignOut = async () => {
  stopAutoSync()
  clearAdminData()
  await logout()
  router.replace('/')
}

onMounted(() => {
  startAutoSync(async () => {
    clearAdminData()
    await logout()
    router.replace('/')
  })
})

onUnmounted(() => {
  stopAutoSync()
})
</script>

<template>
  <header class="sticky top-0 z-40 w-full bg-obsidian-950/90 backdrop-blur-md border-b border-ivory/10">
    <div class="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-14 h-16 sm:h-20 flex items-center justify-between gap-4">
      <!-- Minimal Wordmark matching Navbar & Footer -->
      <button
        type="button"
        @click="navigateTo(role === 'admin' ? '/admin/bookings' : '/admin/inventory')"
        class="group flex items-baseline gap-2.5 select-none text-left focus:outline-none"
      >
        <span class="font-bacasime text-xl sm:text-2xl tracking-[0.18em] uppercase text-ivory group-hover:text-brass-200 transition-colors leading-none">
          RODERICK
        </span>
        <span class="font-italianno text-2xl sm:text-[1.7rem] text-brass-300/85 leading-none">
          Steakhouse
        </span>
        <span class="hidden sm:inline-block self-center ml-1 px-1.5 py-0.5 border border-brass-400/35 text-[9px] font-sans uppercase tracking-[0.22em] text-brass-300 leading-none">
          Ops
        </span>
      </button>

      <!-- Desktop Admin Navigation -->
      <nav class="hidden md:flex items-center gap-8 text-[11px] uppercase tracking-[0.22em] font-sans">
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
          class="lux-btn h-9 px-3.5 border border-ivory/20 text-ivory/75 font-sans text-[10px] uppercase tracking-[0.2em] hover:border-ivory/55 hover:text-ivory inline-flex items-center gap-1.5"
        >
          <Home class="w-3.5 h-3.5" />
          <span class="hidden sm:inline">Home</span>
        </router-link>

        <button
          type="button"
          aria-label="Sign out" :disabled="isSigningOut" @click="handleSignOut"
          class="lux-btn h-9 px-3.5 border border-rose-500/35 text-rose-300 font-sans text-[10px] uppercase tracking-[0.2em] hover:bg-rose-500/10 hover:border-rose-400/60 inline-flex items-center gap-1.5 disabled:opacity-50"
          :aria-busy="isSigningOut"
        >
          <Loader2 v-if="isSigningOut" class="w-3.5 h-3.5 animate-spin" />
          <LogOut v-else class="w-3.5 h-3.5" />
          <span class="hidden sm:inline">{{ isSigningOut ? 'Signing out...' : 'Sign Out' }}</span>
        </button>
      </div>
    </div>

    <!-- Mobile Nav -->
    <div class="md:hidden border-t border-ivory/10 bg-obsidian-950 px-4 py-2 flex items-center justify-around text-[10px] font-sans tracking-[0.22em] uppercase">
      <button
        v-for="item in adminNavItems"
        :key="item.path"
        type="button"
        @click="navigateTo(item.path)"
        :class="route.path === item.path ? 'text-ivory font-semibold border-b border-brass-300 pb-0.5' : 'text-ivory/55'"
        class="py-1 transition-colors"
      >
        {{ item.name }}
      </button>
    </div>
  </header>
</template>
