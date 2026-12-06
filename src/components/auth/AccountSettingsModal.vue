<script setup>
import { X, User, Shield, Mail, Phone } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import { useAuth } from '../../composables/useAuth'

defineProps({
  isOpen: Boolean,
})

const emit = defineEmits(['close'])
const router = useRouter()
const { user, profile, role, displayName, isStaffOrAdmin, logout } = useAuth()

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
  <div
    v-if="isOpen" role="dialog" aria-modal="true" aria-label="Account settings"
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/85"
    @click.self="emit('close')"
  >
    <div class="relative w-full max-w-md bg-obsidian-900 border border-ivory/15 shadow-2xl overflow-hidden">
      <div class="h-[1px] w-full bg-gradient-to-r from-transparent via-brass-400/70 to-transparent"></div>

      <button
        type="button"
        @click="emit('close')"
        class="absolute top-4 right-4 text-ivory/50 hover:text-ivory p-1 transition-colors"
        aria-label="Close"
      >
        <X class="w-5 h-5" />
      </button>

      <div class="p-7 sm:p-8 space-y-5">
        <div class="flex items-center gap-3.5">
          <div class="w-11 h-11 bg-obsidian-950 border border-ivory/15 flex items-center justify-center text-brass-300">
            <User class="w-5 h-5" />
          </div>
          <div>
            <h2 class="font-bacasime text-xl tracking-[0.12em] text-ivory uppercase leading-tight">Account Settings</h2>
            <p class="text-[10px] uppercase tracking-[0.26em] text-brass-300/85 font-sans mt-0.5">{{ role }}</p>
          </div>
        </div>

        <div class="space-y-3 p-4 bg-obsidian-950 border border-ivory/12 text-xs">
          <div class="flex items-center justify-between gap-2">
            <span class="text-ivory/50 uppercase tracking-[0.2em] text-[10px] font-sans">Name</span>
            <span class="font-alegreya text-sm text-ivory font-medium">{{ displayName }}</span>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-ivory/50 uppercase tracking-[0.2em] text-[10px] font-sans inline-flex items-center gap-1.5">
              <Mail class="w-3 h-3 text-brass-300/80" /> Email
            </span>
            <span class="font-mono text-ivory/85 truncate">{{ user?.email }}</span>
          </div>
          <div v-if="profile?.phone" class="flex items-center justify-between gap-2">
            <span class="text-ivory/50 uppercase tracking-[0.2em] text-[10px] font-sans inline-flex items-center gap-1.5">
              <Phone class="w-3 h-3 text-brass-300/80" /> Phone
            </span>
            <span class="font-mono text-ivory/85">{{ profile.phone }}</span>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-2">
          <button
            v-if="isStaffOrAdmin"
            type="button"
            @click="goToAdmin"
            class="w-full sm:w-auto px-4 py-2.5 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[10px] font-semibold tracking-[0.22em] uppercase hover:bg-brass-300 hover:border-brass-300 transition-all inline-flex items-center justify-center gap-1.5"
          >
            <Shield class="w-3.5 h-3.5" />
            <span>Operations Portal</span>
          </button>

          <button
            type="button"
            @click="handleLogout"
            class="w-full sm:w-auto ml-auto px-4 py-2.5 border border-rose-500/40 text-rose-300 text-[10px] font-sans font-medium tracking-[0.22em] uppercase hover:bg-rose-500/10 transition-colors"
          >
            Log Out
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
