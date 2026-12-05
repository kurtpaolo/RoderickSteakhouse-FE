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
  <header class="sticky top-0 z-40 w-full bg-obsidian-950/90 backdrop-blur-md border-b border-ivory/10">
    <div class="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-14 h-16 sm:h-20 flex items-center justify-between gap-4">
      <!-- Minimal Wordmark (Consistent with Footer) -->
      <button
        type="button"
        @click="navigateTo('/')"
        class="group flex items-baseline gap-2.5 select-none text-left focus:outline-none"
      >
        <span class="font-bacasime text-xl sm:text-2xl tracking-[0.18em] uppercase text-ivory group-hover:text-brass-200 transition-colors leading-none">
          RODERICK
        </span>
        <span class="font-italianno text-2xl sm:text-[1.7rem] text-brass-300/85 leading-none">
          Steakhouse
        </span>
      </button>

      <!-- Desktop Navigation -->
      <nav class="hidden md:flex items-center gap-8 text-[11px] uppercase tracking-[0.22em] font-sans">
        <button
          v-for="item in navItems"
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

        <button
          v-if="isAuthenticated"
          type="button"
          @click="emit('open-my-bookings')"
          class="relative py-2 transition-colors hover:text-ivory text-ivory/55 font-normal"
        >
          MY BOOKINGS
        </button>
      </nav>

      <!-- Right Actions -->
      <div class="flex items-center gap-3 flex-shrink-0">
        <!-- Sign In (Guest) -->
        <button
          v-if="!isAuthenticated"
          type="button"
          @click="emit('open-auth')"
          class="px-2.5 sm:px-3 py-2 font-sans text-[11px] tracking-[0.2em] uppercase text-ivory/70 hover:text-ivory transition-colors whitespace-nowrap"
        >
          Sign In
        </button>

        <!-- Primary Reserve CTA -->
        <button
          type="button"
          @click="emit('open-reserve')"
          class="px-4 sm:px-6 py-2 sm:py-2.5 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[10px] sm:text-[11px] font-semibold tracking-[0.22em] uppercase hover:bg-brass-300 hover:border-brass-300 active:scale-[0.98] transition-all whitespace-nowrap"
        >
          Reserve Now
        </button>

        <!-- Account Menu (Authenticated Users) -->
        <div v-if="isAuthenticated" ref="dropdownRef" class="relative">
          <button
            type="button"
            @click="isDropdownOpen = !isDropdownOpen"
            aria-label="Account Menu"
            class="h-9 w-9 rounded-lg bg-obsidian-900/70 border border-ivory/20 hover:border-ivory/55 text-ivory/80 hover:text-ivory flex items-center justify-center transition-colors"
          >
            <User class="w-4 h-4" />
          </button>

          <div
            v-if="isDropdownOpen"
            class="absolute right-0 mt-2 w-44 rounded-lg bg-obsidian-900 border border-ivory/15 shadow-2xl py-1.5 z-50 text-xs font-sans"
          >
            <button
              v-if="isStaffOrAdmin"
              type="button"
              @click="handleGoAdmin"
              class="w-full px-3.5 py-2 text-left text-brass-300 hover:bg-ivory/5 font-medium flex items-center gap-2 transition-colors"
            >
              <Shield class="w-3.5 h-3.5" />
              <span>Admin</span>
            </button>

            <button
              type="button"
              @click="handleOpenSettings"
              class="w-full px-3.5 py-2 text-left text-ivory/90 hover:bg-ivory/5 flex items-center gap-2 transition-colors"
            >
              <Settings class="w-3.5 h-3.5 text-ivory/60" />
              <span>Settings</span>
            </button>

            <div class="my-1 border-t border-ivory/10"></div>

            <button
              type="button"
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

    <!-- Mobile Navigation -->
    <div class="md:hidden border-t border-ivory/10 bg-obsidian-950/95 px-4 py-2 flex items-center justify-around text-[10px] font-sans tracking-[0.2em] uppercase">
      <button
        v-for="item in navItems"
        :key="item.path"
        type="button"
        @click="navigateTo(item.path)"
        :class="route.path === item.path ? 'text-ivory font-medium' : 'text-ivory/55'"
        class="py-1 transition-colors"
      >
        {{ item.name }}
      </button>
      <button
        v-if="isAuthenticated"
        type="button"
        @click="emit('open-my-bookings')"
        class="py-1 text-ivory/55 hover:text-ivory transition-colors"
      >
        MY BOOKINGS
      </button>
    </div>
  </header>
</template>
