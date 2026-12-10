<script setup>
import { X, User, Shield, Mail, Phone, LogOut, Loader2 } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import { useAuth } from '../../composables/useAuth'

defineProps({
  isOpen: Boolean,
})

const emit = defineEmits(['close'])
const router = useRouter()
const { user, profile, role, displayName, isStaffOrAdmin, logout, isSigningOut } = useAuth()

const goToAdmin = () => {
  emit('close')
  router.push('/admin')
}

const handleLogout = async () => {
  await logout()
  emit('close')
}
</script>

<template>
  <Transition name="lux-modal">
    <div
      v-if="isOpen" role="dialog" aria-modal="true" aria-label="Account settings"
      class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-obsidian-950/85 backdrop-blur-sm"
      @click.self="emit('close')"
    >
      <div class="lux-modal-panel relative w-full max-w-md max-h-[90dvh] flex flex-col rounded-sm bg-obsidian-900 border border-white/20 shadow-2xl overflow-hidden">
      <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-300/75 to-transparent flex-shrink-0"></div>

      <!-- Modal Header -->
      <div class="px-5 sm:px-7 py-4 sm:py-5 border-b border-white/15 flex items-start justify-between gap-4 flex-shrink-0">
        <div>
          <p class="text-[10px] font-sans uppercase tracking-[0.26em] text-white/60">Profile</p>
          <h2 class="font-bacasime text-2xl tracking-[0.06em] text-white leading-none mt-1.5">
            Account Settings
          </h2>
        </div>

        <button
          type="button"
          @click="emit('close')"
          class="text-white/60 hover:text-white p-1.5 -mr-1.5 transition-colors"
          aria-label="Close"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <div class="p-5 sm:p-7 space-y-5 overflow-y-auto overscroll-contain">
        <!-- Identity Strip -->
        <div class="flex items-center justify-between gap-3 pb-5 border-b border-white/15">
          <div class="flex items-center gap-3.5 min-w-0">
            <div class="w-11 h-11 rounded-none bg-white/[0.06] border border-white/20 flex items-center justify-center text-white flex-shrink-0">
              <User class="w-5 h-5 text-white/85" />
            </div>
            <div class="min-w-0">
              <div class="font-alegreya text-xl text-white font-medium truncate leading-tight">
                {{ displayName }}
              </div>
              <div class="text-xs text-white/60 truncate mt-0.5 font-sans">
                {{ user?.email }}
              </div>
            </div>
          </div>

          <span
            v-if="role"
            class="px-2.5 py-1 rounded-none bg-white/10 border border-white/25 font-sans text-[10px] leading-none font-medium uppercase tracking-[0.18em] text-white flex-shrink-0"
          >
            {{ role }}
          </span>
        </div>

        <!-- Account Details -->
        <div class="rounded-sm bg-white/[0.03] border border-white/15 divide-y divide-white/10 text-xs">
          <div class="px-4 py-3 flex items-center justify-between gap-4">
            <span class="text-white/60 uppercase tracking-[0.18em] text-[10px] font-sans">Name</span>
            <span class="font-alegreya text-[15px] text-white font-medium truncate">{{ displayName }}</span>
          </div>

          <div class="px-4 py-3 flex items-center justify-between gap-4">
            <span class="text-white/60 uppercase tracking-[0.18em] text-[10px] font-sans inline-flex items-center gap-1.5 flex-shrink-0">
              <Mail class="w-3.5 h-3.5 text-white/55" /> Email
            </span>
            <span class="font-sans text-[13px] text-white/90 truncate">{{ user?.email }}</span>
          </div>

          <div v-if="profile?.phone" class="px-4 py-3 flex items-center justify-between gap-4">
            <span class="text-white/60 uppercase tracking-[0.18em] text-[10px] font-sans inline-flex items-center gap-1.5 flex-shrink-0">
              <Phone class="w-3.5 h-3.5 text-white/55" /> Phone
            </span>
            <span class="font-mono text-[13px] text-white/90">{{ profile.phone }}</span>
          </div>
        </div>

        <!-- Footer Actions -->
        <div class="pt-1 flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            v-if="isStaffOrAdmin"
            type="button"
            @click="goToAdmin"
            class="lux-btn w-full sm:w-auto px-5 py-2.5 rounded-sm bg-white text-obsidian-950 font-sans text-[10px] font-semibold tracking-[0.2em] uppercase hover:bg-brass-200 inline-flex items-center justify-center gap-1.5"
          >
            <Shield class="w-3.5 h-3.5" />
            <span>Operations Portal</span>
          </button>

          <button
            type="button"
            :disabled="isSigningOut" @click="handleLogout"
            class="lux-btn w-full sm:w-auto ml-auto px-4 py-2.5 rounded-sm border border-rose-400/45 bg-rose-500/10 text-rose-200 text-[10px] font-sans font-medium tracking-[0.2em] uppercase hover:bg-rose-500/20 hover:border-rose-400 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            :aria-busy="isSigningOut"
          >
            <Loader2 v-if="isSigningOut" class="w-3.5 h-3.5 animate-spin" />
            <LogOut v-else class="w-3.5 h-3.5" />
            <span>{{ isSigningOut ? 'Signing out...' : 'Log Out' }}</span>
          </button>
        </div>
      </div>
    </div>
    </div>
  </Transition>
</template>
