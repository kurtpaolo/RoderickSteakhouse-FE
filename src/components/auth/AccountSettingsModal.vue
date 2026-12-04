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
    v-if="isOpen"
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/85"
    @click.self="emit('close')"
  >
    <div class="relative w-full max-w-md bg-espresso-900 border border-brass-400/40 rounded-xl shadow-2xl overflow-hidden">
      <div class="h-1 w-full bg-gradient-to-r from-brass-400/20 via-brass-400 to-brass-400/20"></div>

      <button
        @click="emit('close')"
        class="absolute top-4 right-4 text-ivory-muted hover:text-ivory p-1"
        aria-label="Close"
      >
        <X class="w-5 h-5" />
      </button>

      <div class="p-6 sm:p-8 space-y-5">
        <div class="flex items-center gap-3">
          <div class="w-11 h-11 rounded-lg bg-obsidian-950 border border-brass-400/50 flex items-center justify-center text-brass-400">
            <User class="w-5 h-5" />
          </div>
          <div>
            <h2 class="font-cinzel text-lg font-bold tracking-widest text-ivory uppercase">Account Settings</h2>
            <p class="text-[10px] uppercase tracking-[0.2em] text-brass-400 font-mono">{{ role }}</p>
          </div>
        </div>

        <div class="space-y-3 p-4 rounded-lg bg-obsidian-950 border border-brass-400/20 text-xs">
          <div class="flex items-center justify-between gap-2">
            <span class="text-ivory-muted uppercase tracking-wider text-[10px]">Name</span>
            <span class="text-ivory font-semibold">{{ displayName }}</span>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-ivory-muted uppercase tracking-wider text-[10px] inline-flex items-center gap-1">
              <Mail class="w-3 h-3 text-brass-400" /> Email
            </span>
            <span class="font-mono text-ivory/90 truncate">{{ user?.email }}</span>
          </div>
          <div v-if="profile?.phone" class="flex items-center justify-between gap-2">
            <span class="text-ivory-muted uppercase tracking-wider text-[10px] inline-flex items-center gap-1">
              <Phone class="w-3 h-3 text-brass-400" /> Phone
            </span>
            <span class="font-mono text-ivory/90">{{ profile.phone }}</span>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2">
          <button
            v-if="isStaffOrAdmin"
            @click="goToAdmin"
            class="w-full sm:w-auto px-4 py-2 rounded bg-brass-400 text-obsidian-950 font-cinzel text-[11px] font-bold tracking-widest uppercase hover:bg-brass-300 inline-flex items-center justify-center gap-1.5"
          >
            <Shield class="w-3.5 h-3.5" />
            <span>Open Admin Dashboard</span>
          </button>

          <button
            @click="handleLogout"
            class="w-full sm:w-auto ml-auto px-4 py-2 rounded border border-rose-500/40 text-rose-300 text-[11px] font-cinzel tracking-widest uppercase hover:bg-rose-500/10"
          >
            Log Out
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
