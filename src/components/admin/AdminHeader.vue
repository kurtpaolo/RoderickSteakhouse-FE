<script setup>
import { useRoute, useRouter } from 'vue-router'
import { RefreshCw, ExternalLink, LogOut } from 'lucide-vue-next'
import { useAuth } from '../../composables/useAuth'
import { useAdminData } from '../../composables/useAdminData'

const route = useRoute()
const router = useRouter()
const { logout } = useAuth()
const { isRefreshing, isLoading, loadOverview, clearAdminData } = useAdminData()

const adminNavItems = [
  { name: 'BOOKINGS', path: '/admin/bookings' },
  { name: 'MENU', path: '/admin/menu' },
  { name: 'INVENTORY', path: '/admin/inventory' },
]

const navigateTo = (path) => {
  router.push(path)
}

const handleRefresh = async () => {
  try {
    await loadOverview(true)
  } catch (err) {
    if (err?.response?.status === 401 || err?.response?.status === 403) {
      clearAdminData()
      await logout()
      router.replace('/admin/login')
    }
  }
}

const handleSignOut = async () => {
  clearAdminData()
  await logout()
  router.replace('/admin/login')
}
</script>

<template>
  <header class="sticky top-0 z-40 w-full bg-obsidian-950/90 backdrop-blur-md border-b border-brass-400/20">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
      <!-- Top-left Brand Title matching Home Page Header -->
      <div
        @click="navigateTo('/admin/bookings')"
        class="cursor-pointer group flex items-center gap-3 select-none"
      >
        <div class="w-8 h-8 rounded border border-brass-400/60 flex items-center justify-center text-brass-400 group-hover:border-brass-300 transition-colors">
          <span class="font-cinzel text-base font-bold">R</span>
        </div>
        <div class="flex flex-col">
          <span class="font-cinzel text-lg sm:text-xl font-bold tracking-[0.2em] text-ivory group-hover:text-brass-300 transition-colors">
            RODERICK
          </span>
          <span class="text-[8px] uppercase tracking-[0.3em] text-brass-400 font-medium">
            STEAKHOUSE
          </span>
        </div>
      </div>

      <!-- Separate Admin Navigation Pages -->
      <nav class="hidden md:flex items-center space-x-9 text-xs uppercase tracking-[0.2em] font-cinzel">
        <button
          v-for="item in adminNavItems"
          :key="item.path"
          @click="navigateTo(item.path)"
          class="relative py-2 transition-colors hover:text-brass-300 font-medium"
          :class="route.path === item.path ? 'text-brass-400 font-semibold' : 'text-ivory/70'"
        >
          {{ item.name }}
          <span
            v-if="route.path === item.path"
            class="absolute bottom-0 left-0 w-full h-[2px] bg-brass-400"
          ></span>
        </button>
      </nav>

      <!-- Right Controls -->
      <div class="flex items-center gap-2">
        <button
          @click="handleRefresh"
          :disabled="isRefreshing || isLoading"
          title="Refresh Data"
          class="h-9 px-3 rounded border border-brass-400/30 text-brass-300 text-xs hover:bg-brass-400/10 inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': isRefreshing }" />
          <span class="hidden sm:inline">{{ isRefreshing ? 'Syncing...' : 'Refresh' }}</span>
        </button>

        <router-link
          to="/"
          class="h-9 px-3 rounded border border-ivory/20 text-ivory/80 text-xs hover:border-brass-400/50 hover:text-brass-300 inline-flex items-center gap-1.5"
        >
          <span class="hidden sm:inline">Public Site</span>
          <ExternalLink class="w-3.5 h-3.5" />
        </router-link>

        <button
          @click="handleSignOut"
          class="h-9 px-3 rounded bg-rose-950/70 border border-rose-500/40 text-rose-200 text-xs hover:bg-rose-900/80 inline-flex items-center gap-1.5"
        >
          <LogOut class="w-3.5 h-3.5" />
          <span class="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    </div>

    <!-- Mobile Nav -->
    <div class="md:hidden border-t border-brass-400/10 bg-obsidian-950 px-4 py-2 flex items-center justify-around text-[10px] font-cinzel tracking-widest uppercase">
      <button
        v-for="item in adminNavItems"
        :key="item.path"
        @click="navigateTo(item.path)"
        :class="route.path === item.path ? 'text-brass-400 font-bold' : 'text-ivory/60'"
        class="py-1"
      >
        {{ item.name }}
      </button>
    </div>
  </header>
</template>
