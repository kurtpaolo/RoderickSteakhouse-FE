<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '../../composables/useAuth'
import { User, LogOut, Settings, Shield } from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()
const { isAuthenticated, isStaffOrAdmin, logout } = useAuth()

const emit = defineEmits(['open-reserve', 'open-auth', 'open-my-bookings', 'open-settings'])

const isDropdownOpen = ref(false)
const dropdownRef = ref(null)

const handleLogout = async () => {
  isDropdownOpen.value = false
  await logout()
}

const handleGoAdmin = () => {
  isDropdownOpen.value = false
  router.push('/admin')
}

const handleOpenSettings = () => {
  isDropdownOpen.value = false
  emit('open-settings')
}

const handleClickOutside = (event) => {
  if (dropdownRef.value && !dropdownRef.value.contains(event.target)) {
    isDropdownOpen.value = false
  }
}

onMounted(() => document.addEventListener('click', handleClickOutside))
onUnmounted(() => document.removeEventListener('click', handleClickOutside))

const navItems = [
  { name: 'HOME', path: '/' },
  { name: 'ABOUT', path: '/about' },
  { name: 'LOCATION', path: '/location' },
  { name: 'MENU', path: '/menu' },
]

const navigateTo = (path) => {
  isDropdownOpen.value = false
  router.push(path)
}
</script>

<template>
  <header class="sticky top-0 z-40 w-full bg-obsidian-950/90 backdrop-blur-md border-b border-brass-400/20">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
      <div
        @click="navigateTo('/')"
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

      <nav class="hidden md:flex items-center space-x-8 text-xs uppercase tracking-[0.2em] font-cinzel">
        <button
          v-for="item in navItems"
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

        <button
          v-if="isAuthenticated"
          @click="emit('open-my-bookings')"
          class="relative py-2 transition-colors hover:text-brass-300 font-medium text-ivory/70"
        >
          MY BOOKINGS
        </button>
      </nav>

      <div class="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
        <!-- Sign In Button (Guest) -->
        <button
          v-if="!isAuthenticated"
          @click="emit('open-auth')"
          class="h-9 px-2.5 sm:px-3 rounded text-[11px] font-cinzel tracking-widest uppercase text-ivory/80 hover:text-brass-300 transition-colors inline-flex items-center whitespace-nowrap"
        >
          Sign In
        </button>

        <!-- Dominant CTA placed before the profile box -->
        <button
          @click="emit('open-reserve')"
          class="h-9 px-3 sm:px-5 rounded border border-brass-400 bg-brass-400 text-obsidian-950 font-cinzel text-[10px] sm:text-[11px] font-bold tracking-[0.14em] sm:tracking-[0.16em] uppercase hover:bg-brass-300 active:scale-95 transition-all shadow-md shadow-brass-400/10 inline-flex items-center justify-center whitespace-nowrap"
        >
          RESERVE NOW
        </button>

        <!-- Empty Profile Box + Dropdown (Authenticated Users) -->
        <div v-if="isAuthenticated" ref="dropdownRef" class="relative">
          <button
            @click="isDropdownOpen = !isDropdownOpen"
            aria-label="Account Menu"
            class="h-9 w-9 rounded bg-espresso-900 border border-brass-400/35 hover:border-brass-400 text-brass-400 flex items-center justify-center transition-colors"
          >
            <User class="w-4 h-4" />
          </button>

          <div
            v-if="isDropdownOpen"
            class="absolute right-0 mt-2 w-44 rounded-lg bg-espresso-900 border border-brass-400/35 shadow-2xl py-1.5 z-50 text-xs"
          >
            <button
              v-if="isStaffOrAdmin"
              @click="handleGoAdmin"
              class="w-full px-3.5 py-2 text-left text-brass-300 hover:bg-brass-400/10 font-semibold flex items-center gap-2 transition-colors"
            >
              <Shield class="w-3.5 h-3.5" />
              <span>Admin</span>
            </button>

            <button
              @click="handleOpenSettings"
              class="w-full px-3.5 py-2 text-left text-ivory hover:bg-brass-400/10 flex items-center gap-2 transition-colors"
            >
              <Settings class="w-3.5 h-3.5 text-brass-400" />
              <span>Settings</span>
            </button>

            <div class="my-1 border-t border-brass-400/15"></div>

            <button
              @click="handleLogout"
              class="w-full px-3.5 py-2 text-left text-rose-300 hover:bg-rose-500/10 flex items-center gap-2 transition-colors"
            >
              <LogOut class="w-3.5 h-3.5" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <div class="md:hidden border-t border-brass-400/10 bg-obsidian-950 px-4 py-2 flex items-center justify-around text-[10px] font-cinzel tracking-widest uppercase">
      <button
        v-for="item in navItems"
        :key="item.path"
        @click="navigateTo(item.path)"
        :class="route.path === item.path ? 'text-brass-400 font-bold' : 'text-ivory/60'"
        class="py-1"
      >
        {{ item.name }}
      </button>
      <button
        v-if="isAuthenticated"
        @click="emit('open-my-bookings')"
        class="py-1 text-ivory/70 hover:text-brass-300"
      >
        MY BOOKINGS
      </button>
    </div>
  </header>
</template>
