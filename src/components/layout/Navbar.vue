<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '../../composables/useAuth'
import { User, LogOut, Settings, Shield, Loader2 } from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()
const { user, displayName, isAuthenticated, isStaffOrAdmin, logout, isSigningOut } = useAuth()

const emit = defineEmits(['open-reserve', 'open-auth', 'open-settings'])

const isDropdownOpen = ref(false)
const dropdownRef = ref(null)

const handleLogout = async () => {
  try {
    await logout()
  } finally {
    isDropdownOpen.value = false
  }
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
          v-if="isAuthenticated && !isStaffOrAdmin"
          type="button"
          @click="navigateTo('/my-bookings')"
          class="relative py-2 transition-colors hover:text-ivory"
          :class="route.path === '/my-bookings' ? 'text-ivory font-medium' : 'text-ivory/55 font-normal'"
        >
          MY BOOKINGS
          <span
            v-if="route.path === '/my-bookings'"
            class="absolute bottom-0 left-0 w-full h-[1.5px] bg-brass-300/85"
          ></span>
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
          class="lux-btn px-4 sm:px-6 py-2 sm:py-2.5 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[10px] sm:text-[11px] font-semibold tracking-[0.22em] uppercase hover:bg-brass-300 hover:border-brass-300 whitespace-nowrap"
        >
          Reserve Now
        </button>

        <!-- Account Menu (Authenticated Users) -->
        <div v-if="isAuthenticated" ref="dropdownRef" class="relative">
          <button
            type="button"
            @click="isDropdownOpen = !isDropdownOpen"
            aria-label="Account Menu"
            class="lux-btn h-9 w-9 bg-obsidian-900 border flex items-center justify-center"
            :class="isDropdownOpen
              ? 'border-ivory/70 text-ivory'
              : 'border-ivory/20 text-ivory/75 hover:border-ivory/55 hover:text-ivory'"
          >
            <User class="w-4 h-4" />
          </button>

          <Transition name="lux-popover">
            <div
              v-if="isDropdownOpen"
              style="transform-origin: top right;"
              class="absolute right-0 mt-2.5 w-52 bg-obsidian-900 border border-ivory/20 shadow-2xl z-50 overflow-hidden"
            >
              <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-400/70 to-transparent"></div>

              <div v-if="user" class="px-4 py-3 border-b border-ivory/10 bg-obsidian-950/60">
                <div class="font-alegreya text-[15px] text-ivory leading-tight truncate">
                  {{ displayName || 'Patron' }}
                </div>
                <div class="font-mono text-[10px] text-ivory/45 truncate mt-0.5">
                  {{ user.email }}
                </div>
              </div>

              <div class="py-1.5">
                <button
                  v-if="isStaffOrAdmin"
                  type="button"
                  @click="handleGoAdmin"
                  class="w-full px-4 py-2.5 text-left font-sans text-[10px] uppercase tracking-[0.2em] text-brass-300 hover:bg-ivory/5 flex items-center gap-2.5 transition-colors"
                >
                  <Shield class="w-3.5 h-3.5" />
                  <span>Admin</span>
                </button>

                <button
                  type="button"
                  @click="handleOpenSettings"
                  class="w-full px-4 py-2.5 text-left font-sans text-[10px] uppercase tracking-[0.2em] text-ivory/80 hover:text-ivory hover:bg-ivory/5 flex items-center gap-2.5 transition-colors"
                >
                  <Settings class="w-3.5 h-3.5 text-ivory/55" />
                  <span>Settings</span>
                </button>

                <div class="my-1 border-t border-ivory/10"></div>

                <button
                  type="button"
                  :disabled="isSigningOut" @click="handleLogout"
                  class="w-full px-4 py-2.5 text-left font-sans text-[10px] uppercase tracking-[0.2em] text-rose-300 hover:bg-rose-500/10 flex items-center gap-2.5 transition-colors disabled:opacity-50"
                  :aria-busy="isSigningOut"
                >
                  <Loader2 v-if="isSigningOut" class="w-3.5 h-3.5 animate-spin" />
                  <LogOut v-else class="w-3.5 h-3.5" />
                  <span>{{ isSigningOut ? 'Signing out...' : 'Log Out' }}</span>
                </button>
              </div>
            </div>
          </Transition>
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
        v-if="isAuthenticated && !isStaffOrAdmin"
        type="button"
        @click="navigateTo('/my-bookings')"
        :class="route.path === '/my-bookings' ? 'text-ivory font-medium border-b border-brass-300 pb-0.5' : 'text-ivory/55'"
        class="py-1 hover:text-ivory transition-colors"
      >
        MY BOOKINGS
      </button>
    </div>
  </header>
</template>
