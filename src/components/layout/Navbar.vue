<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '../../composables/useAuth'
import { User, LogOut, Settings, Shield, Loader2, Menu, X } from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()
const { user, displayName, isAuthenticated, isStaffOrAdmin, logout, isSigningOut } = useAuth()

const emit = defineEmits(['open-reserve', 'open-auth', 'open-settings'])

const isDropdownOpen = ref(false)
const isMobileMenuOpen = ref(false)
const dropdownRef = ref(null)
const headerRef = ref(null)

const closeAllMenus = () => {
  isDropdownOpen.value = false
  isMobileMenuOpen.value = false
}

watch(() => route.fullPath, closeAllMenus)

const handleLogout = async () => {
  try {
    await logout()
  } finally {
    closeAllMenus()
  }
}

const handleGoAdmin = () => {
  closeAllMenus()
  router.push('/admin')
}

const handleOpenSettings = () => {
  closeAllMenus()
  emit('open-settings')
}

const handleOpenAuthFromDrawer = () => {
  closeAllMenus()
  emit('open-auth')
}

const handleClickOutside = (event) => {
  // Ignore clicks whose original target (such as a swapped v-if SVG icon) was detached from the DOM.
  if (!event.target?.isConnected) return
  if (dropdownRef.value && !dropdownRef.value.contains(event.target)) {
    isDropdownOpen.value = false
  }
  if (headerRef.value && !headerRef.value.contains(event.target)) {
    isMobileMenuOpen.value = false
  }
}

const handleEscape = (event) => {
  if (event.key === 'Escape') closeAllMenus()
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
  document.addEventListener('keydown', handleEscape)
})
onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
  document.removeEventListener('keydown', handleEscape)
})

const navItems = [
  { name: 'HOME', path: '/' },
  { name: 'ABOUT', path: '/about' },
  { name: 'LOCATION', path: '/location' },
  { name: 'MENU', path: '/menu' },
]

const navigateTo = (path) => {
  closeAllMenus()
  router.push(path)
}
</script>

<template>
  <header ref="headerRef" class="sticky top-0 z-40 w-full bg-obsidian-950/90 backdrop-blur-md border-b border-ivory/10">
    <div class="max-w-[1440px] mx-auto px-4 sm:px-10 lg:px-14 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-4">
      <!-- Minimal Wordmark (Consistent with Footer) -->
      <button
        type="button"
        @click="navigateTo('/')"
        class="group flex items-baseline gap-1.5 sm:gap-2.5 select-none text-left focus:outline-none min-w-0"
      >
        <span class="font-bacasime text-lg sm:text-2xl tracking-[0.16em] sm:tracking-[0.18em] uppercase text-ivory group-hover:text-brass-200 transition-colors leading-none">
          RODERICK
        </span>
        <span class="font-italianno text-xl sm:text-[1.7rem] text-brass-300/85 leading-none">
          Steakhouse
        </span>
      </button>

      <!-- Desktop Navigation -->
      <nav class="hidden lg:flex items-center gap-6 xl:gap-8 text-[11px] uppercase tracking-[0.22em] font-sans">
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
      <div class="flex items-center gap-2 sm:gap-3 flex-shrink-0">
        <!-- Sign In (Guest, tablet/desktop bar; phones use the drawer) -->
        <button
          v-if="!isAuthenticated"
          type="button"
          @click="emit('open-auth')"
          class="hidden sm:inline-flex px-3 py-2 font-sans text-[11px] tracking-[0.2em] uppercase text-ivory/70 hover:text-ivory transition-colors whitespace-nowrap"
        >
          Sign In
        </button>

        <!-- Primary Reserve CTA -->
        <button
          type="button"
          @click="emit('open-reserve')"
          class="lux-btn px-3 sm:px-6 py-2 sm:py-2.5 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[10px] sm:text-[11px] font-semibold tracking-[0.18em] sm:tracking-[0.22em] uppercase hover:bg-brass-300 hover:border-brass-300 whitespace-nowrap"
        >
          <span class="sm:hidden">Reserve</span>
          <span class="hidden sm:inline">Reserve Now</span>
        </button>

        <!-- Account Menu (Authenticated Users) -->
        <div v-if="isAuthenticated" ref="dropdownRef" class="relative">
          <button
            type="button"
            @click.stop="isMobileMenuOpen = false; isDropdownOpen = !isDropdownOpen"
            aria-label="Account Menu"
            class="lux-btn h-9 w-9 bg-obsidian-900 border flex items-center justify-center"
            :class="isDropdownOpen
              ? 'border-ivory/70 text-ivory'
              : 'border-ivory/20 text-ivory/75 hover:border-ivory/55 hover:text-ivory'"
          >
            <User class="w-4 h-4 pointer-events-none" />
          </button>

          <Transition name="lux-popover">
            <div
              v-if="isDropdownOpen"
              style="transform-origin: top right;"
              class="absolute right-0 mt-2.5 w-52 max-w-[calc(100vw-2rem)] bg-obsidian-900 border border-ivory/20 shadow-2xl z-50 overflow-hidden"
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

        <!-- Mobile & Tablet 3-Line Menu Trigger -->
        <button
          type="button"
          @click.stop="isDropdownOpen = false; isMobileMenuOpen = !isMobileMenuOpen"
          :aria-expanded="isMobileMenuOpen"
          aria-controls="mobile-primary-nav"
          aria-label="Toggle navigation menu"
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

    <!-- Mobile & Tablet Top-to-Bottom Animated Navigation Drawer -->
    <div
      class="lg:hidden absolute top-full inset-x-0 z-50 mobile-drawer"
      :class="{ 'is-open': isMobileMenuOpen }"
      :aria-hidden="!isMobileMenuOpen"
    >
      <nav
        id="mobile-primary-nav"
        aria-label="Mobile navigation"
        class="min-h-0 overflow-hidden bg-obsidian-950 border-b border-ivory/15 shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
      >
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-400/60 to-transparent"></div>

        <div class="px-4 py-3 divide-y divide-ivory/10">
          <div class="space-y-0.5 pb-2">
            <button
              v-for="item in navItems"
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

            <button
              v-if="isAuthenticated && !isStaffOrAdmin"
              type="button"
              @click="navigateTo('/my-bookings')"
              class="w-full min-h-[44px] px-3 flex items-center justify-between text-left font-sans text-[11px] uppercase tracking-[0.24em] transition-colors border-l-2"
              :class="route.path === '/my-bookings'
                ? 'border-brass-300 text-ivory font-semibold bg-ivory/[0.04]'
                : 'border-transparent text-ivory/65 hover:text-ivory hover:bg-ivory/[0.03]'"
            >
              <span>MY BOOKINGS</span>
            </button>
          </div>

          <div v-if="!isAuthenticated" class="pt-3 pb-1 sm:hidden">
            <button
              type="button"
              @click="handleOpenAuthFromDrawer"
              class="lux-btn w-full min-h-[44px] px-4 border border-ivory/25 bg-white/[0.04] text-ivory font-sans text-[11px] font-medium uppercase tracking-[0.22em] hover:border-ivory/60"
            >
              Sign In / Register
            </button>
          </div>
        </div>
      </nav>
    </div>
  </header>
</template>
