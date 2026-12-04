<script setup>
import { ref, onMounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Lock, Mail, ArrowRight, ShieldAlert, Loader2 } from 'lucide-vue-next'
import { useAuth } from '../../composables/useAuth'
import { scrollToFirstError } from '../../utils/formScroll'

const route = useRoute()
const router = useRouter()
const { isAuthenticated, isStaffOrAdmin, login, logout } = useAuth()

const email = ref('')
const password = ref('')
const errorMessage = ref('')
const fieldErrors = ref({})
const infoMessage = ref('')
const isSubmitting = ref(false)
const loginCardRef = ref(null)

const scrollError = async () => {
  await nextTick()
  scrollToFirstError(loginCardRef.value)
}

const clearFieldError = (field) => {
  if (fieldErrors.value[field]) {
    delete fieldErrors.value[field]
  }
}

onMounted(async () => {
  if (route.query.notice === 'customer_logged_out') {
    infoMessage.value = 'Active customer session was signed out. Sign in with staff credentials.'
  } else if (isAuthenticated.value && !isStaffOrAdmin.value) {
    await logout()
    infoMessage.value = 'Active customer session was signed out for security.'
  }
})

const handleAdminLogin = async () => {
  errorMessage.value = ''
  fieldErrors.value = {}
  infoMessage.value = ''
  if (!email.value.trim()) fieldErrors.value.email = 'Please enter your staff email.'
  if (!password.value) fieldErrors.value.password = 'Please enter your password.'
  if (Object.keys(fieldErrors.value).length > 0) {
    await scrollError()
    return
  }

  isSubmitting.value = true
  try {
    const payload = await login(email.value, password.value)
    const userRole = payload?.user?.role

    if (userRole !== 'admin' && userRole !== 'staff') {
      await logout()
      errorMessage.value = 'Access denied. Staff or Administrator account required.'
      await scrollError()
      return
    }

    router.replace('/admin/bookings')
  } catch (err) {
    const errors = err?.response?.data?.errors
    if (errors) {
      for (const [key, messages] of Object.entries(errors)) {
        if (messages?.[0]) fieldErrors.value[key] = messages[0]
      }
    } else {
      errorMessage.value = err?.response?.data?.message || 'Invalid credentials.'
    }
    await scrollError()
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory flex items-center justify-center p-4">
    <div ref="loginCardRef" class="w-full max-w-md bg-espresso-900 border border-brass-400/40 rounded-xl shadow-2xl overflow-hidden">
      <div class="h-1 w-full bg-gradient-to-r from-brass-400/20 via-brass-400 to-brass-400/20"></div>

      <div class="p-8 space-y-6">
        <div class="text-center">
          <div class="inline-flex items-center justify-center w-12 h-12 border border-brass-400/60 rounded-full mb-3 text-brass-400 bg-obsidian-950">
            <span class="font-cinzel text-xl font-bold tracking-widest">R</span>
          </div>
          <h1 class="text-2xl font-cinzel tracking-[0.2em] text-ivory uppercase">Operations Portal</h1>
          <p class="text-xs text-ivory-muted tracking-wider mt-1 uppercase">
            Authorized Staff &amp; Management Sign In
          </p>
        </div>

        <div v-if="infoMessage" class="p-3 rounded bg-amber-950/60 border border-amber-500/40 text-amber-200 text-xs">
          {{ infoMessage }}
        </div>

        <!-- Sign In Form -->
        <form @submit.prevent="handleAdminLogin" novalidate class="space-y-4">
          <div :data-error="Boolean(fieldErrors.email)">
            <label class="block text-[11px] font-semibold tracking-wider text-brass-300 uppercase mb-1.5">
              Staff Email Address
            </label>
            <div class="relative">
              <Mail class="w-4 h-4 text-ivory-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="email"
                type="email"
                @input="clearFieldError('email'); errorMessage = ''"
                placeholder="admin@rodericksteakhouse.ph"
                class="w-full pl-9 pr-3 py-2.5 rounded-lg bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory-muted/40 focus:outline-none"
                :class="fieldErrors.email ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
              />
            </div>
            <p v-if="fieldErrors.email" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.email }}</p>
          </div>

          <div :data-error="Boolean(fieldErrors.password)">
            <label class="block text-[11px] font-semibold tracking-wider text-brass-300 uppercase mb-1.5">
              Password
            </label>
            <div class="relative">
              <Lock class="w-4 h-4 text-ivory-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="password"
                type="password"
                @input="clearFieldError('password'); errorMessage = ''"
                placeholder="••••••••"
                class="w-full pl-9 pr-3 py-2.5 rounded-lg bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory-muted/40 focus:outline-none"
                :class="fieldErrors.password ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
              />
            </div>
            <p v-if="fieldErrors.password" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.password }}</p>
          </div>

          <div v-if="errorMessage" role="alert" :data-error="true" class="p-3 rounded bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs flex items-center gap-2">
            <ShieldAlert class="w-4 h-4 text-rose-400 flex-shrink-0" />
            <span>{{ errorMessage }}</span>
          </div>

          <button
            type="submit"
            :disabled="isSubmitting"
            class="w-full py-3 rounded-lg bg-brass-400 text-obsidian-950 font-cinzel text-xs font-bold tracking-widest uppercase hover:bg-brass-300 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Loader2 v-if="isSubmitting" class="w-4 h-4 animate-spin" />
            <span>{{ isSubmitting ? 'Verifying Access...' : 'Enter Operations Console' }}</span>
            <ArrowRight v-if="!isSubmitting" class="w-4 h-4" />
          </button>
        </form>

        <div class="pt-4 border-t border-brass-400/15 text-center">
          <router-link
            to="/"
            class="text-[11px] font-cinzel tracking-widest uppercase text-ivory-muted hover:text-brass-300 transition-colors"
          >
            ← Return to Customer Site
          </router-link>
        </div>
      </div>
    </div>
  </div>
</template>
